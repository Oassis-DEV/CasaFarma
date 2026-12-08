// ==============================================================================
// CasaFarma - Histórico de receitas médicas do utente (Server Component)
// Cada receita fica ligada à encomenda que a exigiu e ao estado de validação RT.
// ==============================================================================

import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileText,
  Package,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { getCurrentSession } from '@/lib/auth/session';
import { db, DbOrder, DbPharmacyProfile } from '@/lib/db';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { buttonClasses } from '@/components/ui/Button';
import { formatDate } from '@/lib/utils/format';

export const instant = false;

export const metadata = {
  title: 'As minhas receitas | CasaFarma Angola',
  description: 'Consulte as receitas médicas submetidas e o respetivo estado de validação.',
  robots: { index: false, follow: false },
};

const PRESCRIPTION_STATUS = {
  PENDING_VALIDATION: {
    label: 'Em validação',
    tone: 'warning' as const,
    icon: Clock,
    description: 'O farmacêutico responsável técnico está a analisar a receita.',
  },
  APPROVED: {
    label: 'Validada',
    tone: 'success' as const,
    icon: CheckCircle2,
    description: 'Receita validada pelo farmacêutico RT. Os medicamentos podem ser dispensados.',
  },
  REJECTED: {
    label: 'Rejeitada',
    tone: 'danger' as const,
    icon: XCircle,
    description: 'A receita não foi aceite. Consulte o motivo e submeta uma nova receita.',
  },
};

function prescriptionOrders(
  orders: (DbOrder & { pharmacy?: DbPharmacyProfile })[]
): (DbOrder & { pharmacy?: DbPharmacyProfile })[] {
  return orders.filter((order) => order.requiresPrescription && order.prescriptionUrl);
}

export default async function CustomerPrescriptionsPage() {
  await connection();

  const session = await getCurrentSession();
  if (!session || session.role !== 'CUSTOMER') {
    redirect('/auth/login?redirect=/dashboard/customer/prescriptions');
  }

  const orders = prescriptionOrders(await db.order.listByCustomer(session.userId)).sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
  );

  const pendingCount = orders.filter(
    (order) => (order.prescriptionStatus || 'PENDING_VALIDATION') === 'PENDING_VALIDATION'
  ).length;
  const approvedCount = orders.filter((order) => order.prescriptionStatus === 'APPROVED').length;
  const rejectedCount = orders.filter((order) => order.prescriptionStatus === 'REJECTED').length;

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="sticky top-0 z-20 border-b border-border bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link
            href="/dashboard/customer"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-brand hover:underline"
          >
            <ArrowLeft size={16} aria-hidden />
            Voltar ao painel
          </Link>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-text-muted">
            <FileText size={14} aria-hidden />
            Receitas médicas
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1000px] flex-1 space-y-5 px-4 py-6 pb-24 sm:px-6 sm:pb-8 lg:px-8">
        <div className="space-y-1">
          <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
            As minhas receitas
          </h1>
          <p className="text-sm leading-relaxed text-text-secondary">
            Todas as receitas submetidas no checkout, com o estado de validação do farmacêutico
            responsável técnico (RT) inscrito na Ordem dos Farmacêuticos de Angola.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card className="p-5">
            <span className="flex items-center gap-1.5 text-sm text-text-muted">
              <Clock size={16} aria-hidden />
              Em validação
            </span>
            <span className="mt-1 block text-2xl font-bold tabular-nums text-ink">
              {pendingCount}
            </span>
          </Card>
          <Card className="p-5">
            <span className="flex items-center gap-1.5 text-sm text-text-muted">
              <ShieldCheck size={16} aria-hidden />
              Validadas
            </span>
            <span className="mt-1 block text-2xl font-bold tabular-nums text-ink">
              {approvedCount}
            </span>
          </Card>
          <Card className="p-5">
            <span className="flex items-center gap-1.5 text-sm text-text-muted">
              <ShieldAlert size={16} aria-hidden />
              Rejeitadas
            </span>
            <span className="mt-1 block text-2xl font-bold tabular-nums text-ink">
              {rejectedCount}
            </span>
          </Card>
        </div>

        {orders.length === 0 ? (
          <Card>
            <EmptyState
              icon={<FileText size={28} aria-hidden />}
              title="Ainda não submeteu receitas"
              description="Quando encomendar um medicamento sujeito a receita médica, o comprovativo ficará disponível nesta página."
              action={
                <Link href="/marketplace" className={buttonClasses({ className: 'gap-2' })}>
                  <Package size={16} aria-hidden />
                  Explorar catálogo
                </Link>
              }
            />
          </Card>
        ) : (
          <ul className="space-y-3">
            {orders.map((order) => {
              const statusKey = order.prescriptionStatus || 'PENDING_VALIDATION';
              const status = PRESCRIPTION_STATUS[statusKey];
              const StatusIcon = status.icon;
              const isImage = order.prescriptionUrl?.startsWith('data:image/');
              const isPdf = order.prescriptionUrl?.startsWith('data:application/pdf');

              return (
                <li key={order.id}>
                  <Card className="space-y-4 p-5">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-bold text-ink">
                            #{order.orderNumber}
                          </span>
                          <Badge tone={status.tone} size="sm" icon={<StatusIcon size={12} aria-hidden />}>
                            {status.label}
                          </Badge>
                        </div>
                        <p className="text-sm text-text-secondary">
                          {order.pharmacy?.tradeName || 'Farmácia parceira'} ·{' '}
                          {formatDate(order.createdAt)}
                        </p>
                        <p className="text-xs leading-relaxed text-text-muted">
                          {status.description}
                        </p>
                        {statusKey === 'REJECTED' && order.prescriptionRejectionReason && (
                          <p className="rounded-md border border-danger/30 bg-danger-tint px-3 py-2 text-xs font-medium text-danger">
                            Motivo: {order.prescriptionRejectionReason}
                          </p>
                        )}
                        {statusKey === 'APPROVED' && order.prescriptionValidatedAt && (
                          <p className="text-xs text-text-muted">
                            Validada em {formatDate(order.prescriptionValidatedAt)}
                            {order.prescriptionValidatedBy
                              ? ` por ${order.prescriptionValidatedBy}`
                              : ''}
                          </p>
                        )}
                      </div>

                      <Link
                        href={`/orders/${order.id}/invoice`}
                        className={buttonClasses({
                          variant: 'secondary',
                          className: 'shrink-0 gap-1.5 self-start sm:self-auto',
                        })}
                      >
                        <FileText size={16} aria-hidden />
                        Ver encomenda
                      </Link>
                    </div>

                    <details className="rounded-md border border-border bg-surface-alt">
                      <summary className="flex min-h-11 cursor-pointer items-center gap-1.5 px-3 text-sm font-medium text-brand">
                        <FileText size={15} aria-hidden />
                        Ver receita submetida
                      </summary>
                      <div className="space-y-3 border-t border-border p-3">
                        {isImage ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={order.prescriptionUrl}
                            alt={`Receita médica da encomenda ${order.orderNumber}`}
                            className="mx-auto max-h-[420px] rounded-md border border-border"
                          />
                        ) : isPdf ? (
                          <iframe
                            src={order.prescriptionUrl}
                            title={`Receita médica da encomenda ${order.orderNumber}`}
                            className="h-[420px] w-full rounded-md border border-border bg-surface"
                          />
                        ) : (
                          <p className="text-sm text-text-secondary">
                            Receita registada como referência externa:{' '}
                            <span className="font-mono text-xs text-ink">
                              {order.prescriptionUrl}
                            </span>
                          </p>
                        )}
                      </div>
                    </details>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}
