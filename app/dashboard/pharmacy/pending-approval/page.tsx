// ==============================================================================
// CasaFarma - Painel de Aviso de Auditoria e Conta em Análise (MINSA / ARMED)
// ==============================================================================

import React from 'react';
import { getCurrentSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { logoutAction } from '@/app/actions/auth';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { AlertTriangle, Clock, FileText, ShieldX } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

// Rota dependente da sessão no topo da árvore.
export const instant = false;

export default async function PharmacyPendingApprovalPage() {
  await connection();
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

  const heading = isRejected
    ? 'Credenciamento não homologado'
    : isSuspended
      ? 'Licença temporariamente suspensa'
      : 'Conta em análise pelo Ministério da Saúde / Administração';

  const summary = isRejected
    ? 'A documentação apresentada não cumpre os requisitos regulatórios do MINSA ou do Alvará Comercial.'
    : isSuspended
      ? 'A atividade desta farmácia no marketplace foi suspensa preventivamente pelo órgão fiscalizador.'
      : 'Os seus dados e licenças estão sob auditoria documental da comissão reguladora da CasaFarma e do MINSA.';

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface px-4 py-12 sm:px-6 lg:px-8">
      <Card className="w-full max-w-2xl overflow-hidden p-0">
        {/* Banner Superior Regulatório */}
        <div
          className={`p-6 text-surface sm:p-8 ${
            isRejected ? 'bg-danger' : isSuspended ? 'bg-ink' : 'bg-warning'
          }`}
        >
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-surface/20">
              {isRejected || isSuspended ? (
                <ShieldX size={22} aria-hidden />
              ) : (
                <Clock size={22} aria-hidden />
              )}
            </span>
            <div>
              <span className="inline-block rounded-sm bg-surface/20 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide">
                Inspeção sanitária • República de Angola
              </span>
              <h1 className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">{heading}</h1>
            </div>
          </div>
          <p className="mt-2 text-sm text-surface/90">{summary}</p>
        </div>

        {/* Corpo Informativo */}
        <div className="space-y-6 p-6 sm:p-8">
          {/* Alerta de Bloqueio de Operação */}
          <Alert tone="warning" icon={<AlertTriangle size={20} aria-hidden />} title="Bloqueio operacional preventivo">
            O acesso à criação de produtos, gestão de stock e dispensação de receitas médicas
            permanecerá <strong className="text-ink">estritamente bloqueado</strong> até que a
            certidão de funcionamento e a inscrição do Responsável Técnico na{' '}
            <strong className="text-ink">Ordem dos Farmacêuticos de Angola (OFA)</strong> sejam
            validadas.
          </Alert>

          {/* Motivo de Rejeição se houver */}
          {isRejected && profile?.rejectionReason && (
            <Alert tone="danger" icon={<ShieldX size={20} aria-hidden />} title="Motivo do indeferimento pelo auditor">
              <span className="italic">{profile.rejectionReason}</span>
            </Alert>
          )}

          {/* Resumo dos Documentos Submetidos */}
          <div>
            <h2 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-text-muted">
              <FileText size={14} aria-hidden />
              Documentação em processamento de auditoria
            </h2>

            <dl className="space-y-0 divide-y divide-border rounded-md border border-border bg-surface-alt px-4 text-sm">
              <Row label="Nome comercial" value={profile?.tradeName} />
              <Row label="NIF empresarial" value={profile?.nif} mono />
              <Row label="Nº alvará comercial" value={profile?.alvaraComercialNumber} mono />
              <Row label="Nº licença MINSA/ARMED" value={profile?.licencaMinsaNumber} mono />
              <Row label="Responsável técnico (RT)" value={profile?.responsavelTecnico} />
              <Row label="Nº carteira profissional OFA" value={profile?.carteiraProfissional} mono />
            </dl>
          </div>

          {/* Tentativa de Acesso a Produtos */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface-alt p-3 text-sm text-text-muted">
            <span>Tentou aceder à gestão de produtos?</span>
            <Badge tone="danger" size="sm" icon={<ShieldX size={12} aria-hidden />}>
              Acesso negado (aguardando parecer)
            </Badge>
          </div>

          {/* Ações e Suporte */}
          <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row">
            <Link
              href="/dashboard/pharmacy/pending-approval"
              className={buttonClasses({
                variant: 'secondary',
                className: 'flex-1 gap-1.5',
              })}
            >
              <Clock size={16} aria-hidden />
              Atualizar estado da análise
            </Link>

            <form action={logoutAction} className="flex-1">
              <Button type="submit" variant="ghost" className="w-full">
                Terminar sessão
              </Button>
            </form>
          </div>
          <p className="text-center text-xs text-text-muted">
            Dúvidas regulatórias? Contacte a fiscalização pelo e-mail{' '}
            <span className="font-medium text-text-secondary">auditoria.minsa@casafarma.ao</span>
          </p>
        </div>
      </Card>
    </div>
  );
}

function Row({
  label,
  value,
  mono = false,
}: {
  label: string;
  value?: string | null;
  mono?: boolean;
}) {
  return (
    <div className="flex justify-between gap-4 py-2.5">
      <dt className="text-text-muted">{label}</dt>
      <dd className={mono ? 'font-mono text-ink' : 'font-semibold text-ink'}>{value || '—'}</dd>
    </div>
  );
}
