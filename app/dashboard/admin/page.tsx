// ==============================================================================
// CasaFarma - Painel Administrativo e Auditoria Regulatória (MINSA / CasaFarma)
// ==============================================================================

import React from 'react';
import { getCurrentSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { logoutAction } from '@/app/actions/auth';
import { redirect } from 'next/navigation';
import AdminDashboardClient from './AdminDashboardClient';

export default async function AdminDashboardPage() {
  const session = await getCurrentSession();

  if (!session || session.role !== 'ADMIN') {
    redirect('/auth/login');
  }

  const allPharmacies = await db.pharmacyProfile.listAll();
  const totalUsers = await db.user.countAll();
  const totalProducts = await db.product.countAll();

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Header Administrativo de Alta Segurança */}
      <header className="bg-purple-950 text-white sticky top-0 z-20 shadow-lg border-b border-purple-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <span className="w-10 h-10 rounded-2xl bg-purple-800 text-white font-black flex items-center justify-center text-lg shadow-inner border border-purple-700">
              🏛️
            </span>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-sm font-black tracking-tight leading-none text-white">
                  Auditoria & Fiscalização Sanitária
                </h1>
                <span className="text-[10px] font-mono bg-purple-900 text-purple-300 px-2 py-0.5 rounded border border-purple-800">
                  v2.6-ANGOLA
                </span>
              </div>
              <span className="text-[11px] text-purple-300 font-medium block mt-0.5">
                República de Angola • MINSA / ARMED / CasaFarma
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <div className="text-right hidden sm:block">
              <span className="text-xs text-purple-200 block">
                Auditor: <strong className="text-white">{session.fullName}</strong>
              </span>
              <span className="text-[10px] text-purple-400 font-mono">
                {session.email}
              </span>
            </div>

            <form action={logoutAction}>
              <button
                type="submit"
                className="text-xs font-bold bg-purple-900 hover:bg-red-950 text-purple-200 hover:text-red-200 px-3.5 py-2 rounded-xl border border-purple-700 hover:border-red-800 transition shadow-sm"
              >
                Encerrar Sessão
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <AdminDashboardClient
          initialPharmacies={allPharmacies}
          totalUsers={totalUsers}
          totalProducts={totalProducts}
          adminName={session.fullName}
        />
      </main>

      {/* Footer Regulatório */}
      <footer className="bg-slate-200/60 border-t border-slate-300 py-4 text-center text-xs text-slate-600">
        Painel Restrito de Auditoria Governamental e Sanitária • Ordem dos Farmacêuticos de Angola (OFA) • MINSA / ARMED
      </footer>
    </div>
  );
}
