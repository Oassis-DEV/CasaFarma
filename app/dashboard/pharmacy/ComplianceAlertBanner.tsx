'use client';

// ==============================================================================
// CasaFarma - Banner Fixo de Alerta e Conformidade Regulatória Sanitária
// Normas: MINSA / ARMED / Ordem dos Farmacêuticos de Angola (OFA)
// ==============================================================================

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ShieldAlert } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils/cn';

interface Props {
  rtName: string;
  ofaNumber: string;
}

const GUIDELINES = [
  {
    title: '1. Retenção de receitas médicas',
    body: 'Medicamentos antimicrobianos, antimaláricos de prescrição e substâncias controladas exigem arquivamento do comprovativo de receita no ato da dispensação conforme o Decreto Presidencial sanitário.',
  },
  {
    title: '2. Carimbo & validação pelo RT',
    body: 'O farmacêutico credenciado pela Ordem dos Farmacêuticos de Angola (OFA) deve conferir a legibilidade, data de validade (máx. 30 dias para receitas agudas) e identificação do médico prescritor.',
  },
  {
    title: '3. Integridade da entrega',
    body: 'Em entregas ao domicílio, o estafeta só pode entregar a encomenda contendo medicamentos sujeitos a receita mediante confirmação da assinatura do destinatário no guia de remessa.',
  },
];

export default function ComplianceAlertBanner({ rtName, ofaNumber }: Props) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className="rounded-lg border-2 border-warning/40 bg-warning-tint/40 p-4 sm:p-5">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-warning text-surface">
            <ShieldAlert size={20} aria-hidden />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="warning" size="sm">
                Alerta regulatório obrigatório • MINSA / ARMED
              </Badge>
              <Badge tone="warning" size="sm" className="font-mono">
                RT: {rtName} ({ofaNumber})
              </Badge>
            </div>

            <p className="mt-1 text-sm font-bold leading-snug text-warning">
              Responsabilidade legal e sanitária na venda e dispensação de medicamentos sob
              prescrição médica.
            </p>

            <p className="mt-0.5 text-xs leading-relaxed text-warning/90">
              É dever <strong>indelegável</strong> da farmácia e do seu Responsável Técnico a
              conferência minuciosa da receita médica (digital ou em papel) antes da libertação
              e entrega de qualquer medicamento da classe <strong>MSRM</strong>.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          aria-expanded={isExpanded}
          className="flex min-h-11 shrink-0 items-center gap-1 self-end rounded-md bg-warning-tint px-3 text-sm font-medium text-warning transition-colors hover:bg-warning/20 sm:self-center"
        >
          {isExpanded ? 'Ocultar detalhes' : 'Ver diretrizes oficiais'}
          {isExpanded ? (
            <ChevronUp size={16} aria-hidden />
          ) : (
            <ChevronDown size={16} aria-hidden />
          )}
        </button>
      </div>

      {isExpanded && (
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-warning/20 pt-4 text-xs md:grid-cols-3">
          {GUIDELINES.map((g) => (
            <div
              key={g.title}
              className={cn('rounded-md border border-warning/30 bg-surface-raised/80 p-3')}
            >
              <span className="mb-1 block font-bold text-warning">{g.title}</span>
              <p className="text-xs leading-relaxed text-text-secondary">{g.body}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
