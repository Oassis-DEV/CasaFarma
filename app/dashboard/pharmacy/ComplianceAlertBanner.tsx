'use client';

// ==============================================================================
// CasaFarma - Banner Fixo de Alerta e Conformidade Regulatória Sanitária
// Normas: MINSA / ARMED / Ordem dos Farmacêuticos de Angola (OFA)
// ==============================================================================

import React, { useState } from 'react';

interface Props {
  rtName: string;
  ofaNumber: string;
}

export default function ComplianceAlertBanner({ rtName, ofaNumber }: Props) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className="bg-amber-500/10 border-2 border-amber-500/40 rounded-2xl p-4 sm:p-5 shadow-sm">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-start space-x-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center text-xl shrink-0 shadow-sm">
            ⚖️
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-amber-950 bg-amber-200/80 px-2 py-0.5 rounded-full">
                Alerta Regulatório Obrigatório • MINSA / ARMED
              </span>
              <span className="text-[11px] font-mono font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded">
                RT: {rtName} ({ofaNumber})
              </span>
            </div>

            <p className="text-xs sm:text-sm font-bold text-amber-950 mt-1 leading-snug">
              Responsabilidade legal e sanitária na venda e dispensação de medicamentos sob prescrição médica.
            </p>

            <p className="text-xs text-amber-900/90 mt-0.5 leading-relaxed">
              É dever <strong>indelegável</strong> da farmácia e do seu Responsável Técnico a conferência minuciosa da receita médica (digital ou em papel) antes da liberação e entrega de qualquer medicamento da classe <strong>MSRM</strong>.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="text-xs font-bold text-amber-900 hover:text-amber-950 bg-amber-200/60 hover:bg-amber-200 px-3 py-1.5 rounded-xl transition shrink-0 self-end sm:self-center"
        >
          {isExpanded ? 'Ocultar Detalhes ▲' : 'Ver Diretrizes Oficiais ▼'}
        </button>
      </div>

      {isExpanded && (
        <div className="mt-4 pt-4 border-t border-amber-500/20 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-amber-950 animate-fadeIn">
          <div className="bg-white/80 p-3 rounded-xl border border-amber-200">
            <span className="font-bold block mb-1">1. Retenção de Receitas Médicas</span>
            <p className="text-[11px] text-slate-700 leading-relaxed">
              Medicamentos antimicrobianos, antimaláricos de prescrição e substâncias controladas exigem arquivamento do comprovativo de receita no ato da dispensação conforme o Decreto Presidencial sanitário.
            </p>
          </div>

          <div className="bg-white/80 p-3 rounded-xl border border-amber-200">
            <span className="font-bold block mb-1">2. Carimbo & Validação pelo RT</span>
            <p className="text-[11px] text-slate-700 leading-relaxed">
              O farmacêutico credenciado pela Ordem dos Farmacêuticos de Angola (OFA) deve conferir a legibilidade, data de validade (máx. 30 dias para receitas agudas) e identificação do médico prescritor.
            </p>
          </div>

          <div className="bg-white/80 p-3 rounded-xl border border-amber-200">
            <span className="font-bold block mb-1">3. Integridade da Entrega</span>
            <p className="text-[11px] text-slate-700 leading-relaxed">
              Em entregas ao domicílio, o estafeta só pode entregar a encomenda contendo medicamentos sujeitos a receita mediante confirmação da assinatura do destinatário no guia de remessa.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

