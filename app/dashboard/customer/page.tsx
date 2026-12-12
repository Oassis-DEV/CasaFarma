// ==============================================================================
// CasaFarma - Painel do Utente (Customer)
// Integrado com rastreamento de pedidos em tempo real e histórico angolano
// ==============================================================================

import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import {
  ArrowRight,
  ClipboardList,
  FileCheck2,
  LogOut,
  MapPin,
  Package,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Store,
  User,
} from 'lucide-react';
import { getCurrentSession } from '@/lib/auth/session';
import { logoutAction } from '@/app/actions/auth';
import { db } from '@/lib/db';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { OrderStatusBadge } from '@/components/ui/OrderStatusBadge';
import { formatDate, formatKz } from '@/lib/utils/format';

// Rota dependente da sessão no topo da árvore.
export const instant = false;

export default async function CustomerDashboardPage() {
  await connection();
  const session = await getCurrentSession();

  if (!session || session.role !== 'CUSTOMER') {
    redirect('/auth/login');
  }

  const [customerOrders, addressesCount] = await Promise.all([
    db.order.listByCustomer(session.userId),
    db.address.listByUser(session.userId).then((list) => list.length),
  ]);

  const activeOrdersCount = customerOrders.filter(
    (o) => o.status !== 'COMPLETED' && o.status !== 'CANCELLED'
  ).length;

  const completedOrdersCount = customerOrders.filter((o) => o.status === 'COMPLETED').length;

  const prescriptionOrdersCount = customerOrders.filter(
    (o) => o.requiresPrescription && o.prescriptionUrl
  ).length;

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="sticky top-0 z-20 border-b border-border bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link href="/dashboard/customer" className="flex items-center gap-2.5" aria-label="CasaFarma — área do utente">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-brand text-sm font-bold text-surface">
              CF
            </span>
            <span className="leading-none">
              <span className="block text-base font-bold tracking-tight text-ink">
                CasaFarma
              </span>
              <span className="block text-[11px] font-medium uppercase tracking-wider text-brand">
                Área do utente
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/orders"
              className={buttonClasses({ variant: 'secondary', className: 'gap-1.5 px-3' })}
            >
              <ClipboardList size={16} strokeWidth={1.75} aria-hidden />
              <span className="hidden sm:inline">Meus pedidos</span>
              <span className="flex h-5 min-w-5 items-center justify-center rounded-sm bg-brand px-1 text-xs font-bold text-surface">
                {activeOrdersCount}
              </span>
            </Link>

            <Link
              href="/dashboard/customer/addresses"
              className={buttonClasses({ variant: 'ghost', className: 'gap-1.5 px-3' })}
            >
              <MapPin size={16} strokeWidth={1.75} aria-hidden />
              <span className="hidden sm:inline">Moradas ({addressesCount})</span>
              <span className="sr-only sm:hidden">Moradas</span>
            </Link>

            <Link
              href="/dashboard/customer/profile"
              className={buttonClasses({ variant: 'ghost', className: 'gap-1.5 px-3' })}
            >
              <User size={16} strokeWidth={1.75} aria-hidden />
              <span className="hidden sm:inline">Perfil</span>
              <span className="sr-only sm:hidden">Perfil</span>
            </Link>

            <Link
              href="/dashboard/security"
              className={buttonClasses({ variant: 'ghost', className: 'gap-1.5 px-3' })}
            >
              <ShieldCheck size={16} strokeWidth={1.75} aria-hidden />
              <span className="hidden sm:inline">Segurança</span>
              <span className="sr-only sm:hidden">Segurança</span>
            </Link>

            <Link
              href="/marketplace"
              className={buttonClasses({ variant: 'ghost', className: 'hidden gap-1.5 px-3 sm:inline-flex' })}
            >
              <Store size={16} strokeWidth={1.75} aria-hidden />
              Catálogo
            </Link>

            <form action={logoutAction}>
              <Button type="submit" variant="ghost" className="gap-1.5 px-3">
                <LogOut size={16} strokeWidth={1.75} aria-hidden />
                <span className="hidden sm:inline">Sair</span>
                <span className="sr-only sm:hidden">Sair</span>
              </Button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1200px] flex-1 space-y-6 px-4 py-6 pb-24 sm:px-6 sm:pb-8 lg:px-8">
        {/* Boas-vindas */}
        <Card className="flex flex-col justify-between gap-4 border-brand/30 bg-brand-tint p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-brand">
              <User size={14} aria-hidden />
              Utente cadastrado
            </span>
            <h1 className="text-xl font-bold tracking-tight text-brand-active sm:text-2xl">
              Bem-vindo, {session.fullName}!
            </h1>
            <p className="max-w-lg text-sm leading-relaxed text-brand">
              Compre medicamentos com conformidade sanitária. As suas receitas médicas são
              validadas por farmacêuticos inscritos na Ordem dos Farmacêuticos de Angola (OFA).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/orders"
              className={buttonClasses({
                variant: 'secondary',
                className: 'gap-1.5',
              })}
            >
              <ClipboardList size={16} aria-hidden />
              Acompanhar pedidos
            </Link>
            <Link href="/marketplace" className={buttonClasses({ className: 'gap-1.5' })}>
              <ShoppingBag size={16} aria-hidden />
              Comprar
            </Link>
          </div>
        </Card>

        {/* Resumo */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Link href="/orders" className="group">
            <Card className="h-full p-5 transition-colors group-hover:border-brand">
              <span className="flex items-center gap-1.5 text-sm text-text-muted">
                <Package size={16} aria-hidden />
                Pedidos em curso
              </span>
              <span className="mt-1 block text-2xl font-bold tabular-nums text-ink">
                {activeOrdersCount}
              </span>
              <span className="mt-1 block text-xs font-medium text-brand">
                {activeOrdersCount > 0 ? 'Acompanhar em tempo real' : 'Nenhum pedido ativo'}
              </span>
            </Card>
          </Link>

          <Link href="/dashboard/customer/prescriptions" className="group">
            <Card className="h-full p-5 transition-colors group-hover:border-brand">
              <span className="flex items-center gap-1.5 text-sm text-text-muted">
                <FileCheck2 size={16} aria-hidden />
                Receitas homologadas
              </span>
              <span className="mt-1 block text-2xl font-bold tabular-nums text-ink">
                {prescriptionOrdersCount}
              </span>
              <span className="mt-1 block text-xs font-medium text-brand">
                Ver histórico de receitas
              </span>
            </Card>
          </Link>

          <Card className="p-5 sm:col-span-2 lg:col-span-1">
            <span className="flex items-center gap-1.5 text-sm text-text-muted">
              <PackageCheck size={16} aria-hidden />
              Pedidos entregues
            </span>
            <span className="mt-1 block text-2xl font-bold tabular-nums text-ink">
              {completedOrdersCount}
            </span>
            <span className="mt-1 block text-xs text-text-muted">Concluídos com sucesso</span>
          </Card>
        </div>

        {/* Encomendas recentes */}
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-ink">
              Minhas encomendas recentes
            </h2>
            <Link
              href="/orders"
              className="-mr-2 inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-md px-2 text-sm font-medium text-brand transition-colors hover:bg-surface-alt hover:underline"
            >
              Ver todas ({customerOrders.length})
              <ArrowRight size={14} aria-hidden />
            </Link>
          </div>

          {customerOrders.length === 0 ? (
            <EmptyState
              icon={<ShoppingBag size={32} aria-hidden />}
              title="Ainda não realizou encomendas"
              description="Explore o catálogo de medicamentos de farmácias licenciadas em Angola."
              action={
                <Link href="/marketplace" className={buttonClasses({ className: 'gap-2' })}>
                  <ShoppingBag size={16} aria-hidden />
                  Explorar catálogo
                </Link>
              }
            />
          ) : (
            <ul className="space-y-2">
              {customerOrders.slice(0, 3).map((order) => (
                <li key={order.id}>
                  <Link
                    href="/orders"
                    className="flex flex-col justify-between gap-3 rounded-md border border-border bg-surface p-4 transition-colors hover:border-border-strong hover:bg-surface-alt/60 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-ink">
                          #{order.orderNumber}
                        </span>
                        <span className="text-xs text-text-muted">
                          {formatDate(order.createdAt)}
                        </span>
                      </div>
                      <p className="truncate text-sm text-text-secondary">
                        {order.pharmacy?.tradeName || 'Farmácia parceira'} ·{' '}
                        {order.items.length} medicamento(s)
                      </p>
                    </div>

                    <div className="flex items-center gap-3 self-start sm:self-auto">
                      <OrderStatusBadge status={order.status} />
                      <span className="text-sm font-bold tabular-nums text-ink">
                        {formatKz(order.totalAmount)}
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </main>
    </div>
  );
}
