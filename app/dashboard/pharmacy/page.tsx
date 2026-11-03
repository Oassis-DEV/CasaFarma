// ==============================================================================
// CasaFarma - Dashboard Operacional da Farmácia Aprovada
// ==============================================================================

import React from 'react';
import { getCurrentSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { logoutAction } from '@/app/actions/auth';
import Link from 'next/link';
import { redirect } from 'next/navigation';

export default async function PharmacyDashboardPage() {
  const session = await getCurrentSession();

  if (!session || session.role !== 'PHARMACY_OWNER') {
    redirect('/auth/login');
  }

  const profile = await db.pharmacyProfile.findByUserId(session.userId);

  // Redireciona para o aviso de auditoria se não estiver aprovada
  if (!profile || profile.statusVerificacao !== 'APPROVED') {
    redirect('/dashboard/pharmacy/pending-approval');
  }

  const productsCount = await db.product.countByPharmacy(profile.id);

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
                {profile.tradeName}
              </h1>
              <span className="text-[11px] text-emerald-700 font-semibold inline-flex items-center mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5"></span>
                Licença MINSA Homologada ({profile.licencaMinsaNumber})
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <span className="text-xs text-slate-500 hidden sm:inline">
              RT: <strong className="text-slate-800">{profile.responsavelTecnico}</strong> ({profile.carteiraProfissional})
            </span>
            <form action={logoutAction}>
              <button
                type="submit"
                className="text-xs font-semibold text-slate-600 hover:text-red-600 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-red-200 transition"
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
        <div className="bg-gradient-to-r from-emerald-800 to-teal-900 rounded-2xl p-6 sm:p-8 text-white shadow-lg flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/30 text-emerald-200 uppercase">
              Farmácia Credenciada • Angola
            </span>
            <h2 className="text-2xl font-extrabold mt-1">
              Painel de Gestão e Dispensação
            </h2>
            <p className="text-xs text-emerald-100/90 mt-1 max-w-xl">
              Localização: {profile.districtOrBairro}, {profile.municipality}, {profile.province} • NIF: {profile.nif}
            </p>
          </div>

          <div className="flex gap-2">
            <Link
              href="/dashboard/pharmacy/products"
              className="py-2.5 px-4 rounded-xl bg-white text-emerald-900 text-xs font-bold hover:bg-emerald-50 transition shadow-sm"
            >
              📦 Gerir Catálogo de Produtos
            </Link>
          </div>
        </div>

        {/* Métricas Operacionais */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <span className="text-xs text-slate-500 font-medium">Produtos em Estoque</span>
            <div className="text-2xl font-bold text-slate-900 mt-1">{productsCount}</div>
            <span className="text-[11px] text-emerald-600 font-medium mt-1 block">Catálogo ativo no marketplace</span>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <span className="text-xs text-slate-500 font-medium">Receitas a Validar</span>
            <div className="text-2xl font-bold text-amber-600 mt-1">2</div>
            <span className="text-[11px] text-amber-700 font-medium mt-1 block">Aguardando parecer do RT</span>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <span className="text-xs text-slate-500 font-medium">Pedidos para Separação</span>
            <div className="text-2xl font-bold text-slate-900 mt-1">5</div>
            <span className="text-[11px] text-slate-500 font-medium mt-1 block">Pagamento confirmado (MCX)</span>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <span className="text-xs text-slate-500 font-medium">Faturação do Mês</span>
            <div className="text-2xl font-bold text-emerald-700 mt-1">680.500 Kz</div>
            <span className="text-[11px] text-emerald-600 font-medium mt-1 block">Transacionado via CasaFarma</span>
          </div>
        </div>

        {/* Acesso rápido ao Catálogo */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Catálogo de Medicamentos e Preços</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Atualize dosagens, princípios ativos, preços em Kwanzas e exigência de receita médica do MINSA.
            </p>
          </div>
          <Link
            href="/dashboard/pharmacy/products"
            className="py-2 px-4 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition"
          >
            Aceder a Produtos &rarr;
          </Link>
        </div>

      </main>
    </div>
  );
}

