import { NextResponse } from 'next/server';
import { connection } from 'next/server';
import { prisma } from '@/lib/db/client';

// Health check operacional: usado por balanceadores/orquestradores e monitorização.
// Não expõe segredos nem detalhes internos de erros.

interface HealthCheck {
  status: 'ok' | 'error';
  latencyMs?: number;
}

function requiredConfigMissing(): string[] {
  const required = ['DATABASE_URL', 'JWT_SECRET'];
  return required.filter((name) => !process.env[name]);
}

export async function GET() {
  await connection();

  const startedAt = Date.now();
  let database: HealthCheck = { status: 'error' };

  try {
    const dbStartedAt = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    database = { status: 'ok', latencyMs: Date.now() - dbStartedAt };
  } catch (error) {
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'health_database_error',
        message: error instanceof Error ? error.name : 'UnknownError',
      })
    );
  }

  const missing = requiredConfigMissing();
  const config: HealthCheck & { missing?: string[] } =
    missing.length === 0
      ? { status: 'ok' }
      : { status: 'error', missing };
  const healthy = database.status === 'ok' && config.status === 'ok';

  return NextResponse.json(
    {
      status: healthy ? 'ok' : 'degraded',
      checks: { database, config },
      version: process.env.APP_VERSION ?? '0.1.0',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      latencyMs: Date.now() - startedAt,
    },
    {
      status: healthy ? 200 : 503,
      headers: { 'Cache-Control': 'no-store' },
    }
  );
}
