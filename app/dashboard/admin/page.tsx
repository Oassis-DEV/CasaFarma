// ==============================================================================
// CasaFarma - Painel Administrativo e Auditoria Regulatória (MINSA / CasaFarma)
// ==============================================================================

import React from 'react';
import Link from 'next/link';
import { FlaskConical, LogOut, ScrollText, ShieldCheck } from 'lucide-react';
import { getCurrentSession } from '@/lib/auth/session';
import { demoModeEnabled } from '@/lib/auth/demoCredentials';
import { db } from '@/lib/db';
import { logoutAction } from '@/app/actions/auth';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonClasses } from '@/components/ui/Button';
import AdminDashboardClient from './AdminDashboardClient';

// Painel 100% dependente da sessão (auth) no topo da árvore: não há shell
// estático útil, por isso a rota renderiza por pedido.
export const instant = false;

export default async function AdminDashboardPage() {
  await connection();
  const session = await getCurrentSession();

  if (!session || session.role !== 'ADMIN') {
    redirect('/auth/login');
  }

  const allPharmacies = await db.pharmacyProfile.listAll();
  const allOrders = await db.order.listAll();
  const totalUsers = await db.user.countAll();
  const totalProducts = await db.product.countAll();
  const showQaCenter = demoModeEnabled();

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      {/* Header Administrativo de Alta Segurança */}
      <header className="sticky top-0 z-20 border-b border-border bg-ink text-surface">
        <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-brand text-surface">
              <ShieldCheck size={20} aria-hidden />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-sm font-bold leading-none tracking-tight text-surface">
                  Auditoria &amp; Fiscalização Sanitária
                </h1>
                <Badge tone="neutral" size="sm" className="border-surface/20 bg-surface/10 font-mono text-surface">
                  v2.6-ANGOLA
                </Badge>
              </div>
              <span className="mt-0.5 block truncate text-xs font-medium text-surface/70">
                República de Angola • MINSA / ARMED / CasaFarma
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <span className="block text-xs text-surface/70">
                Auditor: <strong className="text-surface">{session.fullName}</strong>
              </span>
              <span className="block font-mono text-xs text-surface/50">{session.email}</span>
            </div>

            {showQaCenter ? (
              <Link
                href="/testing"
                className={buttonClasses({
                  variant: 'secondary',
                  className:
                    'gap-1.5 border-surface/20 bg-surface/10 px-3 text-surface hover:bg-surface/20',
                })}
              >
                <FlaskConical size={16} aria-hidden />
                <span className="hidden sm:inline">Centro de QA</span>
                <span className="sr-only sm:hidden">Centro de QA</span>
              </Link>
            ) : null}

            <Link
              href="/dashboard/admin/audit"
              className={buttonClasses({
                variant: 'secondary',
                className:
                  'gap-1.5 border-surface/20 bg-surface/10 px-3 text-surface hover:bg-surface/20',
              })}
            >
              <ScrollText size={16} aria-hidden />
              <span className="hidden sm:inline">Auditoria</span>
              <span className="sr-only sm:hidden">Auditoria</span>
            </Link>

            <Link
              href="/dashboard/security"
              className={buttonClasses({
                variant: 'secondary',
                className:
                  'gap-1.5 border-surface/20 bg-surface/10 px-3 text-surface hover:bg-surface/20',
              })}
            >
              <ShieldCheck size={16} aria-hidden />
              <span className="hidden sm:inline">Segurança</span>
              <span className="sr-only sm:hidden">Segurança</span>
            </Link>

            <form action={logoutAction}>
              <Button
                type="submit"
                variant="secondary"
                className="gap-1.5 border-surface/20 bg-surface/10 px-3 text-surface hover:bg-surface/20"
              >
                <LogOut size={16} aria-hidden />
                <span className="hidden sm:inline">Encerrar sessão</span>
                <span className="sr-only sm:hidden">Encerrar sessão</span>
              </Button>
            </form>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 pb-24 sm:px-6 sm:py-8 lg:px-8">
        <AdminDashboardClient
          initialPharmacies={allPharmacies}
          initialOrders={allOrders}
          totalUsers={totalUsers}
          totalProducts={totalProducts}
          adminName={session.fullName}
        />
      </main>

      {/* Footer Regulatório */}
      <footer className="border-t border-border bg-surface-alt py-4 text-center text-xs text-text-muted">
        Painel restrito de auditoria governamental e sanitária • Ordem dos Farmacêuticos de
        Angola (OFA) • MINSA / ARMED
      </footer>
    </div>
  );
}
