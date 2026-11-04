// ==============================================================================
// CasaFarma - Dashboard Oficial da Farmácia Credenciada (MINSA / ARMED / OFA)
// ==============================================================================

import React from 'react';
import { getCurrentSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { logoutAction } from '@/app/actions/auth';
import { redirect } from 'next/navigation';
import PharmacyDashboardClient from './PharmacyDashboardClient';

export default async function PharmacyDashboardPage() {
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
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Top Navbar Corporativa */}
      <header className="bg-emerald-950 text-white sticky top-0 z-20 shadow-md border-b border-emerald-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <span className="w-10 h-10 rounded-2xl bg-emerald-700 text-white font-black flex items-center justify-center text-base shadow-inner border border-emerald-600">
              CF
            </span>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-sm font-black tracking-tight leading-none text-white">
                  {profile.tradeName}
                </h1>
                <span className="text-[10px] font-mono bg-emerald-900 text-emerald-300 px-2 py-0.5 rounded border border-emerald-800">
                  {profile.province}
                </span>
              </div>
              <span className="text-[11px] text-emerald-300 font-medium block mt-0.5">
                Alvará: <strong className="text-white font-mono">{profile.alvaraComercialNumber}</strong> • Licença MINSA: <strong className="text-white font-mono">{profile.licencaMinsaNumber}</strong>
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <div className="text-right hidden sm:block">
              <span className="text-xs text-emerald-200 block">
                Farmacêutico RT: <strong className="text-white">{profile.responsavelTecnico}</strong>
              </span>
              <span className="text-[10px] text-emerald-400 font-mono">
                Carteira OFA: {profile.carteiraProfissional}
              </span>
            </div>

            <form action={logoutAction}>
              <button
                type="submit"
                className="text-xs font-bold bg-emerald-900 hover:bg-red-950 text-emerald-200 hover:text-red-200 px-3.5 py-2 rounded-xl border border-emerald-800 hover:border-red-900 transition shadow-sm"
              >
                Encerrar Sessão
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <PharmacyDashboardClient
          profile={profile}
          initialProducts={products}
          initialOrders={orders}
        />
      </main>

      {/* Footer Regulatório */}
      <footer className="bg-slate-200/60 border-t border-slate-300 py-4 text-center text-xs text-slate-600">
        Portal de Gestão de Farmácia • CasaFarma Angola • Em conformidade com o Ministério da Saúde (MINSA / ARMED) e a Ordem dos Farmacêuticos de Angola (OFA)
      </footer>
    </div>
  );
}
