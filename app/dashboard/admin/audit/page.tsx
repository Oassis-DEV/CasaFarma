import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { ArrowLeft, Download, ScrollText, Search } from 'lucide-react';
import { getCurrentSession } from '@/lib/auth/session';
import { countAuditLogs, listAuditLogs } from '@/lib/audit';
import { buttonClasses } from '@/components/ui/Button';

export const metadata: Metadata = {
  title: 'Registo de Auditoria | CasaFarma Angola',
};

export const instant = false;

const PAGE_SIZE = 50;

const ACTION_OPTIONS = [
  'PHARMACY_APPROVED',
  'PHARMACY_REJECTED',
  'PHARMACY_SUSPENDED',
  'ORDER_CREATED',
  'ORDER_STATUS_CHANGED',
  'ORDER_CANCELLED',
  'PRESCRIPTION_APPROVED',
  'PRESCRIPTION_REJECTED',
  'PAYMENT_CONFIRMED',
  'PASSWORD_CHANGED',
  'SESSIONS_REVOKED',
  'ADMIN_LOGIN_DENIED',
  'QA_IMPERSONATION',
  'QA_DATABASE_RESET',
] as const;

const ENTITY_OPTIONS = ['PharmacyProfile', 'Order', 'User', 'System'] as const;

function asString(value: string | string[] | undefined): string {
  return typeof value === 'string' ? value : '';
}

function buildQuery(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, value);
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();

  const session = await getCurrentSession();
  if (!session || session.role !== 'ADMIN') {
    redirect('/auth/login?redirect=/dashboard/admin/audit');
  }

  const params = await searchParams;
  const q = asString(params.q).trim();
  const action = asString(params.action);
  const entityType = asString(params.entityType);
  const requestedPage = Number(asString(params.page));
  const page = Number.isFinite(requestedPage) && requestedPage > 0 ? Math.floor(requestedPage) : 1;

  const filters = {
    q: q || undefined,
    action: action || undefined,
    entityType: entityType || undefined,
    page,
    pageSize: PAGE_SIZE,
  };

  const [logs, total] = await Promise.all([
    listAuditLogs(filters),
    countAuditLogs(filters),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const filterQuery = buildQuery({
    q: q || undefined,
    action: action || undefined,
    entityType: entityType || undefined,
  });

  return (
    <div className="min-h-screen bg-surface">
      <header className="border-b border-border bg-ink text-surface">
        <div className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-brand text-surface">
              <ScrollText size={20} aria-hidden />
            </span>
            <div className="min-w-0">
              <h1 className="text-sm font-bold leading-none tracking-tight">
                Registo de Auditoria
              </h1>
              <span className="mt-1 block text-xs text-surface/70">
                Ações administrativas, encomendas, reembolsos e QA
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/dashboard/admin/audit/export${filterQuery}`}
              className={buttonClasses({
                variant: 'secondary',
                className:
                  'gap-1.5 border-surface/20 bg-surface/10 px-3 text-surface hover:bg-surface/20',
              })}
            >
              <Download size={16} aria-hidden />
              Exportar CSV
            </Link>
            <Link
              href="/dashboard/admin"
              className={buttonClasses({
                variant: 'secondary',
                className:
                  'gap-1.5 border-surface/20 bg-surface/10 px-3 text-surface hover:bg-surface/20',
              })}
            >
              <ArrowLeft size={16} aria-hidden />
              Voltar ao painel
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8">
        <form
          method="get"
          className="grid gap-3 rounded-lg border border-border bg-surface-alt p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <label className="flex flex-col gap-1 text-xs font-medium text-text-secondary lg:col-span-2">
            Pesquisar
            <span className="relative">
              <Search
                size={16}
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
              />
              <input
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Ação, entidade, e-mail ou nome do ator"
                className="min-h-10 w-full rounded-md border border-border bg-surface pl-9 pr-3 text-sm text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-brand"
              />
            </span>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-text-secondary">
            Ação
            <select
              name="action"
              defaultValue={action}
              className="min-h-10 rounded-md border border-border bg-surface px-3 text-sm text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <option value="">Todas as ações</option>
              {ACTION_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-text-secondary">
            Entidade
            <select
              name="entityType"
              defaultValue={entityType}
              className="min-h-10 rounded-md border border-border bg-surface px-3 text-sm text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <option value="">Todas as entidades</option>
              {ENTITY_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
            <button
              type="submit"
              className={buttonClasses({ variant: 'primary', className: 'px-4' })}
            >
              Filtrar
            </button>
            <Link
              href="/dashboard/admin/audit"
              className={buttonClasses({ variant: 'secondary', className: 'px-4' })}
            >
              Limpar
            </Link>
            <span className="ml-auto self-center text-xs text-text-muted">
              {total} evento(s) · página {page} de {totalPages}
            </span>
          </div>
        </form>

        <div className="mt-5 overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[900px] border-collapse text-left text-sm">
            <thead className="bg-surface-alt text-xs uppercase tracking-wide text-text-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Data</th>
                <th className="px-4 py-3 font-semibold">Ator</th>
                <th className="px-4 py-3 font-semibold">Ação</th>
                <th className="px-4 py-3 font-semibold">Entidade</th>
                <th className="px-4 py-3 font-semibold">Detalhes</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-text-muted">
                    Nenhum evento de auditoria corresponde aos filtros.
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const metadata = log.metadata
                    ? JSON.stringify(log.metadata)
                    : '';
                  return (
                    <tr key={log.id} className="border-t border-border align-top">
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-text-secondary">
                        {new Intl.DateTimeFormat('pt-AO', {
                          dateStyle: 'short',
                          timeStyle: 'medium',
                        }).format(log.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="block text-sm font-medium text-text-primary">
                          {log.actor?.fullName ?? 'Sistema / não autenticado'}
                        </span>
                        <span className="block text-xs text-text-muted">
                          {log.actor?.email ?? log.actorRole ?? '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex rounded-full border border-border bg-surface-alt px-2 py-0.5 font-mono text-[11px] font-semibold text-text-primary">
                          {log.action}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="block text-sm text-text-primary">{log.entityType}</span>
                        <span className="block break-all font-mono text-xs text-text-muted">
                          {log.entityId ?? '—'}
                        </span>
                      </td>
                      <td className="max-w-[360px] px-4 py-3">
                        <code
                          className="block break-all text-xs text-text-secondary"
                          title={metadata}
                        >
                          {metadata.length > 160 ? `${metadata.slice(0, 160)}…` : metadata || '—'}
                        </code>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <nav className="mt-4 flex items-center justify-between gap-3" aria-label="Paginação da auditoria">
          <Link
            href={`/dashboard/admin/audit${buildQuery({
              q: q || undefined,
              action: action || undefined,
              entityType: entityType || undefined,
              page: page > 1 ? String(page - 1) : undefined,
            })}`}
            aria-disabled={page <= 1}
            className={buttonClasses({
              variant: 'secondary',
              className: page <= 1 ? 'pointer-events-none opacity-50' : '',
            })}
          >
            Anterior
          </Link>
          <span className="text-xs text-text-muted">
            Página {page} de {totalPages}
          </span>
          <Link
            href={`/dashboard/admin/audit${buildQuery({
              q: q || undefined,
              action: action || undefined,
              entityType: entityType || undefined,
              page: page < totalPages ? String(page + 1) : undefined,
            })}`}
            aria-disabled={page >= totalPages}
            className={buttonClasses({
              variant: 'secondary',
              className: page >= totalPages ? 'pointer-events-none opacity-50' : '',
            })}
          >
            Seguinte
          </Link>
        </nav>
      </main>
    </div>
  );
}
