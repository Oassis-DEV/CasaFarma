// ==============================================================================
// CasaFarma — registo de auditoria (V1-006)
// ==============================================================================
//
// Escrita best-effort: uma falha de auditoria nunca deve quebrar a operação
// principal (aprovação, encomenda, reembolso). A tabela `audit_logs` é
// append-only por convenção.

import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db/client';
import type { UserRole } from '@/lib/auth/constants';

export interface AuditEventInput {
  actorId?: string | null;
  actorRole?: UserRole | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string | null;
}

export async function writeAuditLog(event: AuditEventInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: event.actorId ?? null,
        actorRole: event.actorRole ?? null,
        action: event.action,
        entityType: event.entityType,
        entityId: event.entityId ?? null,
        metadata: event.metadata,
        ipAddress: event.ipAddress ?? null,
      },
    });
  } catch (error) {
    console.error('[audit] falha ao registar evento', {
      action: event.action,
      entityType: event.entityType,
      entityId: event.entityId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

export interface AuditFilters {
  q?: string;
  action?: string;
  entityType?: string;
  actorId?: string;
  from?: Date;
  to?: Date;
  page?: number;
  pageSize?: number;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  actorRole: UserRole | null;
  metadata: Prisma.JsonValue;
  ipAddress: string | null;
  createdAt: Date;
  actor: {
    id: string;
    email: string;
    fullName: string;
    role: UserRole;
  } | null;
}

const AUDIT_ACTOR_SELECT = {
  id: true,
  email: true,
  fullName: true,
  role: true,
} as const;

function buildWhere(filters: AuditFilters): Prisma.AuditLogWhereInput {
  const q = filters.q?.trim();
  return {
    ...(filters.action ? { action: filters.action } : {}),
    ...(filters.entityType ? { entityType: filters.entityType } : {}),
    ...(filters.actorId ? { actorId: filters.actorId } : {}),
    ...(filters.from || filters.to
      ? {
          createdAt: {
            ...(filters.from ? { gte: filters.from } : {}),
            ...(filters.to ? { lte: filters.to } : {}),
          },
        }
      : {}),
    ...(q
      ? {
          OR: [
            { action: { contains: q, mode: 'insensitive' } },
            { entityType: { contains: q, mode: 'insensitive' } },
            { entityId: { contains: q, mode: 'insensitive' } },
            { actor: { is: { email: { contains: q, mode: 'insensitive' } } } },
            { actor: { is: { fullName: { contains: q, mode: 'insensitive' } } } },
          ],
        }
      : {}),
  };
}

export async function listAuditLogs(filters: AuditFilters = {}): Promise<AuditLogEntry[]> {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(5000, Math.max(1, filters.pageSize ?? 50));

  const rows = await prisma.auditLog.findMany({
    where: buildWhere(filters),
    orderBy: { createdAt: 'desc' },
    skip: (page - 1) * pageSize,
    take: pageSize,
    include: { actor: { select: AUDIT_ACTOR_SELECT } },
  });

  return rows as AuditLogEntry[];
}

export async function countAuditLogs(filters: AuditFilters = {}): Promise<number> {
  return prisma.auditLog.count({ where: buildWhere(filters) });
}

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export function auditLogsToCsv(rows: AuditLogEntry[]): string {
  const header = [
    'data',
    'ator_email',
    'ator_nome',
    'ator_papel',
    'acao',
    'entidade',
    'entidade_id',
    'ip',
    'detalhes',
  ];
  const lines = rows.map((row) =>
    [
      row.createdAt.toISOString(),
      row.actor?.email ?? '',
      row.actor?.fullName ?? '',
      row.actorRole ?? row.actor?.role ?? '',
      row.action,
      row.entityType,
      row.entityId ?? '',
      row.ipAddress ?? '',
      row.metadata === null || row.metadata === undefined
        ? ''
        : JSON.stringify(row.metadata),
    ]
      .map(csvCell)
      .join(',')
  );

  return [header.map(csvCell).join(','), ...lines].join('\r\n');
}
