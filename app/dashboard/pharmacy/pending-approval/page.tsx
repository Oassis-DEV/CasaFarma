// ==============================================================================
// CasaFarma - Painel de Aviso de Auditoria e Conta em Análise (MINSA / ARMED)
// ==============================================================================

import React from 'react';
import { getCurrentSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { logoutAction } from '@/app/actions/auth';
import Link from 'next/link';
import { redirect } from 'next/navigation';

export default async function PharmacyPendingApprovalPage() {
  const session = await getCurrentSession();

  if (!session || session.role !== 'PHARMACY_OWNER') {
    redirect('/auth/login');
  }

  const profile = await db.pharmacyProfile.findByUserId(session.userId);

  // Se já foi aprovada, redirecionar para o dashboard operacional
  if (profile?.statusVerificacao === 'APPROVED') {
    redirect('/dashboard/pharmacy');
  }

  const isRejected = profile?.statusVerificacao === 'REJECTED';
  const isSuspended = profile?.statusVerificacao === 'SUSPENDED';

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col justify-center items-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl w-full bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
        
        {/* Banner Superior Regulatório */}
        <div className={`p-6 sm:p-8 text-white ${
          isRejected ? 'bg-red-700' : isSuspended ? 'bg-zinc-800' : 'bg-amber-600'
        }`}>
          <div className="flex items-center space-x-3">
            <span className="text-3xl">🏛️</span>
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/20 uppercase tracking-wide">
                Inspeção Sanitária • República de Angola
              </span>
              <h1 className="text-2xl font-extrabold mt-1">
                {isRejected
                  ? 'Credenciamento Não Homologado'
                  : isSuspended
                  ? 'Licença Temporariamente Suspensa'
                  : 'Conta em Análise pelo Ministério da Saúde / Administração'}
              </h1>
            </div>
          </div>
          <p className="mt-2 text-xs sm:text-sm text-white/90">
            {isRejected
              ? 'A documentação apresentada não cumpre os requisitos regulatórios do MINSA ou do Alvará Comercial.'
              : isSuspended
              ? 'A atividade desta farmácia no marketplace foi suspensa preventivamente pelo órgão fiscalizador.'
              : 'Os seus dados e licenças estão sob auditoria documental da comissão reguladora da CasaFarma e do MINSA.'}
          </p>
        </div>

        {/* Corpo Informativo */}
        <div className="p-6 sm:p-8 space-y-6">
          
          {/* Alerta de Bloqueio de Operação */}
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm">
            <p className="font-semibold text-amber-950 mb-1">Bloqueio Operacional Preventivo:</p>
            <p className="leading-relaxed">
              O acesso à criação de produtos, gestão de estoque e dispensação de receitas médicas 
              permanecerá <strong>estritamente bloqueado</strong> até que a certidão de funcionamento 
              e a inscrição do Responsável Técnico na <strong>Ordem dos Farmacêuticos de Angola (OFA)</strong> sejam validadas.
            </p>
          </div>

          {/* Motivo de Rejeição se houver */}
          {isRejected && profile?.rejectionReason && (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-900 text-xs sm:text-sm">
              <p className="font-semibold text-red-950 mb-1">Motivo do Indeferimento pelo Auditor:</p>
              <p className="italic bg-white p-3 rounded-xl border border-red-100">{profile.rejectionReason}</p>
            </div>
          )}

          {/* Resumo dos Documentos Submetidos */}
          <div>
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">
              Documentação em Processamento de Auditoria
            </h3>
            
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-3 text-xs sm:text-sm">
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500">Nome Comercial:</span>
                <span className="font-semibold text-slate-900">{profile?.tradeName}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500">NIF Empresarial:</span>
                <span className="font-mono text-slate-900">{profile?.nif}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500">Nº Alvará Comercial:</span>
                <span className="font-mono text-slate-900">{profile?.alvaraComercialNumber}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500">Nº Licença MINSA/ARMED:</span>
                <span className="font-mono text-slate-900">{profile?.licencaMinsaNumber}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500">Responsável Técnico (RT):</span>
                <span className="font-semibold text-slate-900">{profile?.responsavelTecnico}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Nº Carteira Profissional OFA:</span>
                <span className="font-mono text-slate-900">{profile?.carteiraProfissional}</span>
              </div>
            </div>
          </div>

          {/* Tentativa de Acesso a Produtos */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-500 flex items-center justify-between">
            <span>Tentou aceder à Gestão de Produtos?</span>
            <span className="px-2 py-1 rounded bg-red-100 text-red-700 font-semibold text-[11px]">
              Acesso Negado (Aguardando Parecer)
            </span>
          </div>

          {/* Ações e Suporte */}
          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row gap-3">
            <Link
              href="/dashboard/pharmacy/pending-approval"
              className="flex-1 text-center py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition"
            >
              🔄 Atualizar Estado da Análise
            </Link>

            <form action={logoutAction} className="flex-1">
              <button
                type="submit"
                className="w-full text-center py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold transition shadow-sm"
              >
                Terminar Sessão
              </button>
            </form>
          </div>

          <p className="text-center text-[11px] text-slate-400">
            Dúvidas regulatórias? Contacte a fiscalização pelo e-mail{' '}
            <span className="text-slate-600 font-medium">auditoria.minsa@casafarma.ao</span>
          </p>
        </div>
      </div>
    </div>
  );
}
