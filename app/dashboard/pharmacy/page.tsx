// ==============================================================================
// CasaFarma - Dashboard Oficial da Farmácia Credenciada (MINSA / ARMED / OFA)
// ==============================================================================

import React from 'react';
import Link from 'next/link';
import { LogOut, ShieldCheck } from 'lucide-react';
import { getCurrentSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { logoutAction } from '@/app/actions/auth';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import PharmacyDashboardClient from './PharmacyDashboardClient';

// Rota dependente da sessão no topo da árvore.
export const instant = false;

export default async function PharmacyDashboardPage() {
  await connection();
  const session = await getCurrentSession();

  if (!session || session.role !== 'PHARMACY_OWNER') {
    redirect('/auth/login');
  }

  const profile = await db.pharmacyProfile.findByUserId(session.userId);

  // Redireciona para o aviso regulatório se a farmácia NÃO estiver APROVADA
  if (!profile || profile.statusVerificacao !== 'APPROVED') {
    redirect('/dashboard/pharmacy/pending-approval');
  }

  // Obter produtos e encomendas vinculadas exclusivamente a esta farmácia
  const products = await db.product.listByPharmacy(profile.id);
  const orders = await db.order.listByPharmacy(profile.id);

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      {/* Top Navbar Corporativa */}
      <header className="sticky top-0 z-20 border-b border-brand-hover bg-brand-active text-surface">
        <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-brand-hover text-base font-bold text-surface">
              CF
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-sm font-bold leading-none tracking-tight text-surface">
                  {profile.tradeName}
                </h1>
                <Badge
                  tone="neutral"
                  size="sm"
                  className="border-surface/20 bg-surface/10 text-surface"
                >
                  {profile.province}
                </Badge>
              </div>
              <span className="mt-0.5 block truncate text-xs font-medium text-brand-tint">
                Alvará:{' '}
                <strong className="font-mono text-surface">{profile.alvaraComercialNumber}</strong>{' '}
                • Licença MINSA:{' '}
                <strong className="font-mono text-surface">{profile.licencaMinsaNumber}</strong>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <span className="block text-xs text-brand-tint">
                Farmacêutico RT:{' '}
                <strong className="text-surface">{profile.responsavelTecnico}</strong>
              </span>
              <span className="block font-mono text-xs text-brand-tint/80">
                Carteira OFA: {profile.carteiraProfissional}
              </span>
            </div>

            <Link
              href="/dashboard/security"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-surface/20 bg-surface/10 px-3 text-sm font-medium text-surface transition-colors hover:bg-surface/20"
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

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 pb-24 sm:px-6 sm:py-8 lg:px-8">
        <PharmacyDashboardClient
          profile={profile}
          initialProducts={products}
          initialOrders={orders}
        />
      </main>

      {/* Footer Regulatório */}
      <footer className="border-t border-border bg-surface-alt py-4 text-center text-xs text-text-muted">
        Portal de gestão de farmácia • CasaFarma Angola • Em conformidade com o Ministério da
        Saúde (MINSA / ARMED) e a Ordem dos Farmacêuticos de Angola (OFA)
      </footer>
    </div>
  );
}
