// ==============================================================================
// CasaFarma - Painel do Utente (Customer)
// ==============================================================================

import React from 'react';
import { getCurrentSession } from '@/lib/auth/session';
import { logoutAction } from '@/app/actions/auth';
import { redirect } from 'next/navigation';

export default async function CustomerDashboardPage() {
  const session = await getCurrentSession();

  if (!session || session.role !== 'CUSTOMER') {
    redirect('/auth/login');
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <span className="w-9 h-9 rounded-xl bg-emerald-600 text-white font-bold flex items-center justify-center text-sm shadow-sm">
              CF
            </span>
            <div>
              <h1 className="text-sm font-bold text-slate-900 leading-none">
                CasaFarma Angola
              </h1>
              <span className="text-[11px] text-slate-500">
                Área do Utente • {session.fullName}
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <span className="text-xs text-slate-500 hidden sm:inline">
              Contacto: <strong>{session.phone}</strong>
            </span>
            <form action={logoutAction}>
              <button
                type="submit"
                className="text-xs font-semibold text-slate-600 hover:text-red-600 px-3 py-1.5 rounded-lg border border-slate-200"
              >
                Sair
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        
        {/* Banner de Boas-Vindas */}
        <div className="bg-emerald-700 rounded-2xl p-6 sm:p-8 text-white shadow-lg flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h2 className="text-2xl font-extrabold">
              Olá, {session.fullName}!
            </h2>
            <p className="text-xs text-emerald-100 mt-1 max-w-lg">
              Compre medicamentos com segurança sanitária. Suas receitas médicas são validadas por Farmacêuticos inscritos na Ordem dos Farmacêuticos de Angola (OFA).
            </p>
          </div>

          <button
            type="button"
            className="py-2.5 px-4 rounded-xl bg-white text-emerald-900 text-xs font-bold hover:bg-emerald-50 transition shadow-sm"
          >
            📋 Enviar Nova Receita Médica
          </button>
        </div>

        {/* Resumo de Atividades */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <span className="text-xs text-slate-500 font-medium">Pedidos em Curso</span>
            <div className="text-2xl font-bold text-slate-900 mt-1">1</div>
            <span className="text-[11px] text-emerald-600 font-medium mt-1 block">Aguardando entrega em Luanda</span>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <span className="text-xs text-slate-500 font-medium">Receitas Validadas</span>
            <div className="text-2xl font-bold text-slate-900 mt-1">3</div>
            <span className="text-[11px] text-slate-500 font-medium mt-1 block">Homologadas por Farmácias RT</span>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <span className="text-xs text-slate-500 font-medium">Endereço Principal</span>
            <div className="text-sm font-bold text-slate-900 mt-1 truncate">Maianga, Luanda</div>
            <span className="text-[11px] text-slate-500 font-medium mt-1 block">Rua 4 de Fevereiro</span>
          </div>
        </div>

        {/* Histórico Recente */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-base font-bold text-slate-900 mb-4">Últimos Pedidos</h3>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
            <div>
              <div className="text-xs font-bold text-slate-900">Pedido #CF-AO-2026-00492</div>
              <div className="text-[11px] text-slate-500">Farmácia Central de Luanda • Coartem 20/120mg (x1)</div>
            </div>
            <div className="flex items-center space-x-3">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                Aguardando Validação de Receita
              </span>
              <span className="text-xs font-bold text-slate-900">4.500,00 Kz</span>
            </div>
          </div>
        </div>

      </main>
    </div>
  );
}
