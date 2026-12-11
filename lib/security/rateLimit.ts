// ==============================================================================
// CasaFarma — rate limiting persistente (V1-009)
// ==============================================================================
//
// Janela fixa por chave, guardada em PostgreSQL. As chaves são hashes para não
// armazenar IPs ou identificadores de login em claro. Funciona entre instâncias
// e sobrevive a reinícios, ao contrário de um contador em memória.

import { createHash } from 'node:crypto';
import { prisma } from '@/lib/db/client';

export interface RateLimitRule {
  /** Número de pedidos permitidos por janela. */
  limit: number;
  /** Duração da janela em milissegundos. */
  windowMs: number;
  /** Duração do bloqueio depois de exceder o limite. */
  blockMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export const RATE_LIMITS = {
  loginIdentifier: { limit: 8, windowMs: 15 * 60_000, blockMs: 15 * 60_000 },
  loginIp: { limit: 30, windowMs: 15 * 60_000, blockMs: 15 * 60_000 },
  registerIp: { limit: 5, windowMs: 60 * 60_000, blockMs: 60 * 60_000 },
  checkoutUser: { limit: 10, windowMs: 10 * 60_000, blockMs: 10 * 60_000 },
  passwordChangeUser: { limit: 5, windowMs: 15 * 60_000, blockMs: 15 * 60_000 },
  // Guarda de surto no proxy para POSTs de autenticação/checkout.
  proxyPostIp: { limit: 60, windowMs: 60_000, blockMs: 5 * 60_000 },
} as const satisfies Record<string, RateLimitRule>;

interface RateLimitRow {
  windowStart: Date;
  count: number;
  blockedUntil: Date | null;
}

/** Hash estável de um IP/identificador para usar como chave. */
export function hashRateLimitValue(value: string): string {
  return createHash('sha256').update(value.trim().toLowerCase()).digest('hex').slice(0, 24);
}

export function rateLimitKey(scope: string, value: string): string {
  return `${scope}:${hashRateLimitValue(value)}`;
}

/** Extrai o IP de confiança a partir dos cabeçalhos do pedido. */
export function clientIpFromHeaders(
  getHeader: (name: string) => string | null | undefined
): string {
  const forwarded = getHeader('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return getHeader('x-real-ip')?.trim() || 'unknown';
}

/**
 * Consome uma tentativa da chave indicada.
 * Em desenvolvimento o limite é multiplicado por 5 para não bloquear testes.
 * `RATE_LIMIT_MULTIPLIER` permite ajustar explicitamente.
 */
export async function consumeRateLimit(
  key: string,
  rule: RateLimitRule
): Promise<RateLimitResult> {
  const now = new Date();
  const configuredMultiplier = Number(process.env.RATE_LIMIT_MULTIPLIER);
  const multiplier =
    Number.isFinite(configuredMultiplier) && configuredMultiplier > 0
      ? configuredMultiplier
      : process.env.NODE_ENV === 'production'
        ? 1
        : 5;
  const limit = Math.max(1, Math.floor(rule.limit * multiplier));

  const result = await prisma.$transaction(
    async (tx) => {
      // Garante que a linha existe antes de a bloquear com FOR UPDATE.
      await tx.rateLimitBucket.upsert({
        where: { key },
        create: { key, windowStart: now, count: 0 },
        update: { updatedAt: now },
      });

      const rows = await tx.$queryRaw<RateLimitRow[]>`
        SELECT "windowStart", "count", "blockedUntil"
        FROM "rate_limit_buckets"
        WHERE "key" = ${key}
        FOR UPDATE
      `;
      const row = rows[0];
      if (!row) {
        return { allowed: true, remaining: limit, retryAfterSeconds: 0 };
      }

      let windowStart = row.windowStart;
      let count = row.count;
      let blockedUntil = row.blockedUntil;

      if (blockedUntil && blockedUntil.getTime() <= now.getTime()) {
        // O bloqueio expirou: começa uma janela nova.
        windowStart = now;
        count = 0;
        blockedUntil = null;
      }

      if (blockedUntil && blockedUntil.getTime() > now.getTime()) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: Math.ceil((blockedUntil.getTime() - now.getTime()) / 1000),
        };
      }

      if (now.getTime() - windowStart.getTime() >= rule.windowMs) {
        windowStart = now;
        count = 0;
      }

      count += 1;
      const blocked = count > limit;
      const nextBlockedUntil = blocked ? new Date(now.getTime() + rule.blockMs) : null;

      await tx.rateLimitBucket.update({
        where: { key },
        data: { windowStart, count, blockedUntil: nextBlockedUntil },
      });

      return {
        allowed: !blocked,
        remaining: Math.max(0, limit - count),
        retryAfterSeconds: blocked ? Math.ceil(rule.blockMs / 1000) : 0,
      };
    },
    { timeout: 10_000 }
  );

  if (!result.allowed) {
    // Sem PII: a chave já é um hash.
    console.warn('[rate-limit] pedido bloqueado', {
      scope: key.split(':')[0],
      retryAfterSeconds: result.retryAfterSeconds,
    });
  }

  return result;
}

/** Limpa uma chave (por exemplo, após um login bem-sucedido). */
export async function resetRateLimit(key: string): Promise<void> {
  await prisma.rateLimitBucket.deleteMany({ where: { key } });
}

/** Remove contadores antigos; pode ser chamado por operações de manutenção. */
export async function pruneRateLimitBuckets(olderThanMs = 7 * 24 * 60 * 60_000): Promise<number> {
  const cutoff = new Date(Date.now() - olderThanMs);
  const result = await prisma.rateLimitBucket.deleteMany({
    where: { updatedAt: { lt: cutoff } },
  });
  return result.count;
}
