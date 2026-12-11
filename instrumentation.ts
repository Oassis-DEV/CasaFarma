// ==============================================================================
// CasaFarma — instrumentação e observabilidade (V1-008)
// ==============================================================================
// Registo estruturado em JSON para erros de servidor. Nunca inclui cabeçalhos
// (cookies/authorization) e redige e-mails, telefones, UUIDs e números longos.

import type { Instrumentation } from 'next';

function redact(value: string): string {
  return value
    .replace(/[\w.+-]+@[\w.-]+\.\w+/g, '[email]')
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '[id]')
    .replace(/\+?244[\s-]?\d{3}[\s-]?\d{3}[\s-]?\d{3}/g, '[telefone]')
    .replace(/\b\d{10,}\b/g, '[numero]')
    .replace(/(?<!\d)\d{9}(?!\d)/g, '[telefone]')
    .slice(0, 500);
}

function safePath(path: string): string {
  const withoutQuery = path.split('?')[0] ?? path;
  return redact(withoutQuery).slice(0, 200);
}

function errorDetails(error: unknown): { name: string; message: string; digest?: string } {
  const digest =
    typeof error === 'object' && error !== null && 'digest' in error
      ? String((error as { digest?: unknown }).digest)
      : undefined;

  if (error instanceof Error) {
    return { name: error.name, message: redact(error.message), digest };
  }

  return { name: 'UnknownError', message: redact(String(error)), digest };
}

export function register() {
  if (process.env.NEXT_PHASE === 'phase-production-build') return;

  const required = ['DATABASE_URL'];
  if (process.env.NODE_ENV === 'production') {
    required.push('JWT_SECRET');
  }
  const missing = required.filter((name) => !process.env[name]);

  console.info(
    JSON.stringify({
      level: 'info',
      event: 'server_start',
      runtime: process.env.NEXT_RUNTIME ?? 'nodejs',
      nodeEnv: process.env.NODE_ENV ?? 'development',
      missingEnv: missing,
    })
  );

  if (missing.length > 0 && process.env.NODE_ENV === 'production') {
    throw new Error(
      `Configuração obrigatória em falta: ${missing.join(', ')}. Defina as variáveis antes de arrancar em produção.`
    );
  }
}

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  const details = errorDetails(error);
  const payload = {
    level: 'error',
    event: 'request_error',
    message: details.message,
    errorName: details.name,
    digest: details.digest,
    method: request.method,
    path: safePath(request.path),
    routerKind: context.routerKind,
    routePath: redact(context.routePath),
    routeType: context.routeType,
    renderSource: context.renderSource,
    timestamp: new Date().toISOString(),
  };

  console.error(JSON.stringify(payload));

  const webhook = process.env.ERROR_WEBHOOK_URL;
  if (!webhook) return;

  try {
    await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(3000),
    });
  } catch (reportError) {
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'error_webhook_failed',
        message: reportError instanceof Error ? reportError.name : 'UnknownError',
      })
    );
  }
};
