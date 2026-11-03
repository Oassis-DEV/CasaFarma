// ==============================================================================
// CasaFarma - Painel Administrativo e Auditoria Regulatória (MINSA / CasaFarma)
// ==============================================================================

import React from 'react';
import { getCurrentSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { logoutAction } from '@/app/actions/auth';
import { redirect } from 'next/navigation';
import AdminApprovalList from './AdminApprovalList';

export default async function AdminDashboardPage() {
  const session = await getCurrentSession();

  if (!session || session.role !== 'ADMIN') {
    redirect('/auth/login');
  }

  const allPharmacies = await db.pharmacyProfile.listAll();
  const pendingPharmacies = allPharmacies.filter((p) => p.statusVerificacao === 'PENDING');
  const approvedPharmacies = allPharmacies.filter((p) => p.statusVerificacao === 'APPROVED');
  const rejectedPharmacies = allPharmacies.filter((p) => p.statusVerificacao === 'REJECTED' || p.statusVerificacao === 'SUSPENDED');

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Header Administrativo */}
      <header className="bg-purple-950 text-white sticky top-0 z-10 shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <span className="w-9 h-9 rounded-xl bg-purple-700 text-white font-bold flex items-center justify-center text-sm shadow-inner">
              🏛️
            </span>
            <div>
              <h1 className="text-sm font-bold tracking-tight leading-none">
                Auditoria e Fiscalização Farmacêutica
              </h1>
              <span className="text-[11px] text-purple-300 font-medium">
                MINSA / ARMED • Painel Administrativo CasaFarma
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <span className="text-xs text-purple-200 hidden sm:inline">
              Auditor: <strong className="text-white">{session.fullName}</strong>
            </span>
            <form action={logoutAction}>
              <button
                type="submit"
                className="text-xs font-semibold bg-purple-900 hover:bg-purple-800 text-purple-100 px-3 py-1.5 rounded-lg border border-purple-700 transition"
              >
                Encerrar Auditoria
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        
        {/* Banner de Estatísticas */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider">
              Pendentes de Homologação
            </span>
            <div className="text-3xl font-extrabold text-amber-600 mt-1">
              {pendingPharmacies.length}
            </div>
            <span className="text-[11px] text-amber-700 font-medium mt-1 block">
              Aguardando validação de Alvará e Licença MINSA
            </span>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider">
              Farmácias Ativas e Licenciadas
            </span>
            <div className="text-3xl font-extrabold text-emerald-700 mt-1">
              {approvedPharmacies.length}
            </div>
            <span className="text-[11px] text-emerald-600 font-medium mt-1 block">
              Autorizadas a comercializar medicamentos
            </span>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider">
              Rejeitadas ou Suspensas
            </span>
            <div className="text-3xl font-extrabold text-red-600 mt-1">
              {rejectedPharmacies.length}
            </div>
            <span className="text-[11px] text-red-600 font-medium mt-1 block">
              Documentação irregular ou vencida
            </span>
          </div>
        </div>

        {/* Fila de Auditoria Interativa */}
        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-5 border-b border-slate-200 gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Fila de Homologação de Farmácias em Angola
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Valide a veracidade dos alvarás comerciais e da certidão expedida pelo Ministério da Saúde.
              </p>
            </div>
            <span className="px-3 py-1 bg-purple-100 text-purple-800 rounded-full font-bold text-xs">
              Módulo de Controle Sanitário
            </span>
          </div>

          {/* Componente Cliente para Aprovação/Rejeição Rápida */}
          <AdminApprovalList pharmacies={allPharmacies} />
        </div>

      </main>
    </div>
  );
}

