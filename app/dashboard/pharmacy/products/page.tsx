// ==============================================================================
// CasaFarma - Gestão de Catálogo de Medicamentos e Estoque
// ==============================================================================

import React from 'react';
import { getCurrentSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { logoutAction } from '@/app/actions/auth';
import Link from 'next/link';
import { redirect } from 'next/navigation';

export default async function PharmacyProductsPage() {
  const session = await getCurrentSession();

  if (!session || session.role !== 'PHARMACY_OWNER') {
    redirect('/auth/login');
  }

  const profile = await db.pharmacyProfile.findByUserId(session.userId);

  // Defesa em profundidade: Bloquear se não aprovada
  if (!profile || profile.statusVerificacao !== 'APPROVED') {
    redirect('/dashboard/pharmacy/pending-approval');
  }

  const products = await db.product.listByPharmacy(profile.id);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Link
              href="/dashboard/pharmacy"
              className="w-9 h-9 rounded-xl bg-emerald-600 text-white font-bold flex items-center justify-center text-sm shadow-sm"
            >
              CF
            </Link>
            <div>
              <div className="flex items-center space-x-2">
                <Link href="/dashboard/pharmacy" className="text-xs text-slate-500 hover:underline">
                  {profile.tradeName}
                </Link>
                <span className="text-slate-300">/</span>
                <h1 className="text-sm font-bold text-slate-900 leading-none">
                  Catálogo de Produtos & Medicamentos
                </h1>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <Link
              href="/dashboard/pharmacy"
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg border border-slate-200"
            >
              Voltar ao Painel
            </Link>
            <form action={logoutAction}>
              <button
                type="submit"
                className="text-xs font-semibold text-red-600 hover:text-red-700 px-3 py-1.5 rounded-lg border border-red-200"
              >
                Sair
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Medicamentos Registrados ({products.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Gestão de dosagens, princípios ativos (DCI) e controle de retenção de receitas médicas do MINSA.
            </p>
          </div>

          <button
            type="button"
            className="py-2.5 px-4 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition shadow-sm"
          >
            + Adicionar Medicamento
          </button>
        </div>

        {/* Lista de Medicamentos */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-semibold uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-4">Medicamento / Apresentação</th>
                <th className="py-3.5 px-4">Princípio Ativo (DCI)</th>
                <th className="py-3.5 px-4">Classificação Sanitária</th>
                <th className="py-3.5 px-4">Preço (AOA)</th>
                <th className="py-3.5 px-4">Estoque</th>
                <th className="py-3.5 px-4">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/80 transition">
                  <td className="py-4 px-4 font-medium text-slate-900">
                    <div>{p.name}</div>
                    <div className="text-[11px] text-slate-500">{p.presentation} • {p.dosage}</div>
                  </td>
                  <td className="py-4 px-4 font-mono text-slate-700">
                    {p.activeIngredient}
                  </td>
                  <td className="py-4 px-4">
                    {p.requiresPrescription ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                        🔒 Receita Obrigatória (MINSA)
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                        Venda Livre (OTC)
                      </span>
                    )}
                  </td>
                  <td className="py-4 px-4 font-bold text-slate-900">
                    {p.price.toLocaleString('pt-AO', { minimumFractionDigits: 2 })} Kz
                  </td>
                  <td className="py-4 px-4">
                    <span className={`font-semibold ${p.stock < 20 ? 'text-amber-600' : 'text-slate-700'}`}>
                      {p.stock} un.
                    </span>
                  </td>
                  <td className="py-4 px-4">
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold text-[11px]">
                      Ativo
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

      </main>
    </div>
  );
}

