import React from 'react';
import { AlertTriangle, ChevronDown, Clock, ShieldCheck, XCircle } from 'lucide-react';
import type { DbPharmacyProfile } from '@/lib/db';
import { Badge, type BadgeTone } from './Badge';
import { formatDate } from '@/lib/utils/format';
import { cn } from '@/lib/utils/cn';

type VerificationPharmacy = Pick<
  DbPharmacyProfile,
  | 'tradeName'
  | 'statusVerificacao'
  | 'alvaraComercialNumber'
  | 'licencaMinsaNumber'
  | 'responsavelTecnico'
  | 'carteiraProfissional'
  | 'verifiedAt'
>;

const statusMeta = {
  PENDING: { label: 'Em análise', tone: 'warning' as BadgeTone, Icon: Clock },
  APPROVED: { label: 'Verificada', tone: 'brand' as BadgeTone, Icon: ShieldCheck },
  REJECTED: { label: 'Rejeitada', tone: 'danger' as BadgeTone, Icon: XCircle },
  SUSPENDED: { label: 'Suspensa', tone: 'danger' as BadgeTone, Icon: AlertTriangle },
} as const;

export interface VerificationBadgeProps {
  pharmacy: VerificationPharmacy;
  variant?: 'compact' | 'full';
  className?: string;
}

/**
 * Componente assinatura do CasaFarma.
 * `compact` aparece em cartões de produto; `full` expande os dados de licença
 * (Alvará, Licença MINSA e Farmacêutico OFA) em páginas de farmácia/checkout.
 */
export function VerificationBadge({
  pharmacy,
  variant = 'compact',
  className,
}: VerificationBadgeProps) {
  const meta = statusMeta[pharmacy.statusVerificacao];
  const Icon = meta.Icon;

  if (pharmacy.statusVerificacao !== 'APPROVED') {
    return (
      <Badge
        tone={meta.tone}
        size={variant === 'compact' ? 'sm' : 'md'}
        icon={<Icon size={14} aria-hidden />}
        className={className}
      >
        {meta.label}
      </Badge>
    );
  }

  if (variant === 'compact') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-sm bg-brand-tint px-2 py-0.5 text-xs font-medium text-brand',
          className
        )}
        title="Farmácia com licenças verificadas pelo MINSA/ARMED"
      >
        <ShieldCheck size={14} aria-hidden />
        <span>Verificada</span>
      </span>
    );
  }

  return (
    <details
      className={cn(
        'group rounded-lg border border-border bg-surface-raised',
        className
      )}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2">
          <ShieldCheck size={18} className="shrink-0 text-brand" aria-hidden />
          <span>
            <span className="block text-sm font-bold text-ink">Farmácia verificada</span>
            <span className="block text-xs text-text-muted">
              Licenças confirmadas pelo MINSA/ARMED
            </span>
          </span>
        </span>
        <ChevronDown
          size={18}
          className="shrink-0 text-text-muted transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>

      <div className="space-y-2 border-t border-border px-4 py-3">
        <DataRow label="Alvará Comercial" value={pharmacy.alvaraComercialNumber} />
        <DataRow label="Licença Sanitária (MINSA)" value={pharmacy.licencaMinsaNumber} />
        <DataRow
          label="Farmacêutico RT (OFA)"
          value={`${pharmacy.responsavelTecnico} · ${pharmacy.carteiraProfissional}`}
        />
        <p className="pt-1 text-xs text-text-muted">
          Última verificação: {formatDate(pharmacy.verifiedAt)}
        </p>
      </div>
    </details>
  );
}

function DataRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between">
      <span className="text-xs text-text-muted">{label}</span>
      <span className="font-mono text-sm font-medium text-ink">{value}</span>
    </div>
  );
}
