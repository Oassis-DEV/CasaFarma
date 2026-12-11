// ==============================================================================
// CasaFarma - Módulo Criptográfico de Segurança (Node.js & Next.js 16 Proxy)
// ==============================================================================

import crypto from 'node:crypto';

const DEV_SECRET_FALLBACK = 'casafarma-angola-regulated-marketplace-secret-salt-2026';
const PBKDF2_ITERATIONS = 100_000;

/**
 * Obtém a chave HMAC do ambiente.
 * Em produção é obrigatório definir JWT_SECRET — nunca usar o fallback público,
 * que tornaria os tokens de sessão falsificáveis.
 */
function getSecretKey(): string {
  const secret = process.env.JWT_SECRET;
  if (secret) return secret;

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'JWT_SECRET não está definido. Configure uma chave secreta forte antes de executar em produção.'
    );
  }

  return DEV_SECRET_FALLBACK;
}
const KEY_LEN = 64;
const DIGEST = 'sha512';

export interface SessionPayload {
  userId: string;
  email: string;
  fullName: string;
  role: 'CUSTOMER' | 'PHARMACY_OWNER' | 'ADMIN';
  phone: string;
  pharmacyId?: string;
  tradeName?: string;
  verificationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  /** Versão da sessão do utilizador; incrementada para revogar tokens antigos. */
  sessionVersion: number;
  exp: number; // timestamp em segundos
  iat: number; // timestamp em segundos
}

/**
 * Gera um hash de senha seguro com PBKDF2-SHA512 e Salt aleatório
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, KEY_LEN, DIGEST);
  return `${salt}:${derivedKey.toString('hex')}`;
}

/**
 * Compara a senha informada com o hash salvo (resistente a timing attacks)
 */
export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [salt, originalHash] = storedHash.split(':');
  if (!salt || !originalHash) return false;

  const derivedKey = crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, KEY_LEN, DIGEST);
  const originalBuffer = Buffer.from(originalHash, 'hex');

  if (derivedKey.length !== originalBuffer.length) return false;

  return crypto.timingSafeEqual(derivedKey, originalBuffer);
}

/**
 * Assina um token de sessão seguro com HMAC-SHA256 (formato JWT)
 */
export async function signSessionToken(
  payload: Omit<SessionPayload, 'exp' | 'iat'>,
  expiresInSeconds = 7 * 24 * 60 * 60
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: SessionPayload = {
    ...payload,
    iat: now,
    exp: now + expiresInSeconds,
  };

  const header = { alg: 'HS256', typ: 'JWT' };
  const base64UrlHeader = Buffer.from(JSON.stringify(header)).toString('base64url');
  const base64UrlPayload = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');

  const unsignedToken = `${base64UrlHeader}.${base64UrlPayload}`;
  const signature = crypto
    .createHmac('sha256', getSecretKey())
    .update(unsignedToken)
    .digest('base64url');

  return `${unsignedToken}.${signature}`;
}

/**
 * Verifica e decodifica o token de sessão HMAC-SHA256
 */
export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const [headerB64, payloadB64, signatureB64] = parts;
    const unsignedToken = `${headerB64}.${payloadB64}`;

    const expectedSignature = crypto
      .createHmac('sha256', getSecretKey())
      .update(unsignedToken)
      .digest('base64url');

    const expectedBuffer = Buffer.from(expectedSignature);
    const actualBuffer = Buffer.from(signatureB64);

    if (expectedBuffer.length !== actualBuffer.length) {
      return null;
    }

    if (!crypto.timingSafeEqual(expectedBuffer, actualBuffer)) {
      return null;
    }

    const payloadJson = Buffer.from(payloadB64, 'base64url').toString('utf8');
    const payload: SessionPayload = JSON.parse(payloadJson);

    // Checar expiração temporal
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp < now) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}
