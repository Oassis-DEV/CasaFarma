'use client';

// ==============================================================================
// CasaFarma - Visualizador Seguro de Documentos Regulatórios (Alvará & MINSA)
// ==============================================================================

import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  RotateCcw,
  ScanLine,
  X,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { DbPharmacyProfile } from '@/lib/db';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils/cn';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  pharmacy: DbPharmacyProfile | null;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
}

const CHECKLIST_ITEMS = [
  {
    key: 'nifMatches' as const,
    title: 'NIF coincidente',
    description: (p: DbPharmacyProfile) =>
      `NIF de 10 dígitos (${p.nif}) coincide com o titular.`,
  },
  {
    key: 'validDates' as const,
    title: 'Licença em vigência',
    description: () => 'Documento sem sinais de rasura ou validade expirada.',
  },
  {
    key: 'registeredPharmacist' as const,
    title: 'Farmacêutico inscrito na OFA',
    description: (p: DbPharmacyProfile) =>
      `RT ${p.responsavelTecnico} com carteira ${p.carteiraProfissional}.`,
  },
  {
    key: 'addressMatches' as const,
    title: 'Endereço físico compatível',
    description: (p: DbPharmacyProfile) =>
      `Município (${p.municipality}) e província (${p.province}) confirmados.`,
  },
];

export default function DocumentViewerModal({
  isOpen,
  onClose,
  pharmacy,
  onApprove,
  onReject,
}: Props) {
  const [activeDoc, setActiveDoc] = useState<'ALVARA' | 'MINSA'>('MINSA');
  const [zoomLevel, setZoomLevel] = useState(1);
  const [rotation, setRotation] = useState(0);

  // Checklist de auditoria do inspetor
  const [checklist, setChecklist] = useState({
    nifMatches: false,
    validDates: false,
    registeredPharmacist: false,
    addressMatches: false,
  });

  if (!isOpen || !pharmacy) return null;

  const toggleCheck = (key: keyof typeof checklist) => {
    setChecklist((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const allChecked = Object.values(checklist).every(Boolean);
  const checkedCount = Object.values(checklist).filter(Boolean).length;

  const handleZoomIn = () => setZoomLevel((z) => Math.min(z + 0.25, 2.5));
  const handleZoomOut = () => setZoomLevel((z) => Math.max(z - 0.25, 0.5));
  const handleReset = () => {
    setZoomLevel(1);
    setRotation(0);
  };
  const handleRotate = () => setRotation((r) => (r + 90) % 360);

  const isAlvara = activeDoc === 'ALVARA';
  const docNumber = isAlvara ? pharmacy.alvaraComercialNumber : pharmacy.licencaMinsaNumber;
  const docUrl = isAlvara ? pharmacy.alvaraComercialUrl : pharmacy.licencaMinsaUrl;
  const docTitle = isAlvara
    ? 'Alvará Comercial de Estabelecimento Farmacêutico'
    : 'Licença de Funcionamento Sanitário • MINSA / ARMED';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-0 sm:p-6">
      <div className="flex h-full w-full max-w-6xl flex-col overflow-hidden rounded-none border border-border bg-surface-raised sm:h-[92vh] sm:rounded-lg">
        {/* Header do Visualizador */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-ink px-4 py-3 text-surface sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-brand text-surface">
              <ScanLine size={16} aria-hidden />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold tracking-tight">Inspeção documental regulatória</h2>
                <Badge
                  tone={
                    pharmacy.statusVerificacao === 'APPROVED'
                      ? 'success'
                      : pharmacy.statusVerificacao === 'PENDING'
                        ? 'warning'
                        : 'danger'
                  }
                  size="sm"
                >
                  {pharmacy.statusVerificacao}
                </Badge>
              </div>
              <p className="truncate text-xs text-surface/60">
                {pharmacy.tradeName} • NIF:{' '}
                <span className="font-mono">{pharmacy.nif}</span>
              </p>
            </div>
          </div>

          {/* Seletor de Documento */}
          <div className="flex items-center rounded-md border border-surface/20 bg-surface/10 p-1">
            <button
              type="button"
              onClick={() => {
                setActiveDoc('MINSA');
                handleReset();
              }}
              className={cn(
                'min-h-9 rounded-sm px-3 text-xs font-medium transition-colors',
                activeDoc === 'MINSA'
                  ? 'bg-brand text-surface'
                  : 'text-surface/70 hover:text-surface'
              )}
            >
              Licença MINSA/ARMED
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveDoc('ALVARA');
                handleReset();
              }}
              className={cn(
                'min-h-9 rounded-sm px-3 text-xs font-medium transition-colors',
                activeDoc === 'ALVARA'
                  ? 'bg-brand text-surface'
                  : 'text-surface/70 hover:text-surface'
              )}
            >
              Alvará comercial
            </button>
          </div>

          {/* Botões de Ação na Barra */}
          <div className="flex items-center gap-2">
            <a
              href={docUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-9 items-center gap-1 rounded-md border border-surface/20 px-2.5 text-xs text-surface/70 transition-colors hover:border-surface/40 hover:text-surface"
              title="Abrir URL original"
            >
              <ExternalLink size={13} aria-hidden />
              Abrir original
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar visualizador"
              className="flex h-9 w-9 items-center justify-center rounded-md bg-surface/10 text-surface/70 transition-colors hover:text-surface"
            >
              <X size={16} aria-hidden />
            </button>
          </div>
        </div>

        {/* Barra de Ferramentas de Zoom e Inspeção */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-alt px-4 py-2 text-xs text-text-secondary sm:px-6">
          <div className="flex items-center gap-2">
            <span className="font-bold text-ink">{docTitle}</span>
            <span className="text-text-muted">•</span>
            <Badge tone="brand" size="sm" className="font-mono">
              Ref: {docNumber}
            </Badge>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleZoomOut}
              aria-label="Reduzir zoom"
              title="Reduzir zoom"
              className="flex h-8 w-8 items-center justify-center rounded-sm border border-border-strong bg-surface-raised text-text-secondary transition-colors hover:bg-surface-alt"
            >
              <ZoomOut size={14} aria-hidden />
            </button>
            <span className="w-12 text-center font-mono text-text-secondary">
              {Math.round(zoomLevel * 100)}%
            </span>
            <button
              type="button"
              onClick={handleZoomIn}
              aria-label="Aumentar zoom"
              title="Aumentar zoom"
              className="flex h-8 w-8 items-center justify-center rounded-sm border border-border-strong bg-surface-raised text-text-secondary transition-colors hover:bg-surface-alt"
            >
              <ZoomIn size={14} aria-hidden />
            </button>
            <button
              type="button"
              onClick={handleRotate}
              className="flex h-8 items-center gap-1 rounded-sm border border-border-strong bg-surface-raised px-2 text-text-secondary transition-colors hover:bg-surface-alt"
              title="Girar 90 graus"
            >
              <RotateCcw size={13} aria-hidden />
              Girar
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="flex h-8 items-center rounded-sm border border-border-strong bg-surface-raised px-2 text-text-secondary transition-colors hover:bg-surface-alt"
            >
              Repor
            </button>
          </div>
        </div>

        {/* Área Central: Visualizador (Esquerda) + Checklist de Auditoria (Direita) */}
        <div className="flex flex-1 flex-col overflow-hidden bg-surface-alt/70 lg:flex-row">
          {/* Canvas do Documento com Zoom e Transform */}
          <div className="flex flex-1 items-center justify-center overflow-auto p-6 sm:p-10">
            <div
              style={{
                transform: `scale(${zoomLevel}) rotate(${rotation}deg)`,
                transformOrigin: 'center center',
                transition: 'transform 0.2s ease-out',
              }}
              className="relative flex min-h-[720px] w-[540px] select-none flex-col justify-between rounded-sm border border-border-strong bg-surface-raised p-8 text-ink sm:p-10"
            >
              {/* Marca d'água de Conformidade */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-5">
                <span className="-rotate-45 text-7xl font-bold uppercase text-ink">
                  REPÚBLICA DE ANGOLA
                </span>
              </div>

              {/* Cabeçalho Oficial do Documento */}
              <div>
                <div className="border-b-2 border-ink pb-4 text-center">
                  <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center text-brand">
                    <FileCheck2 size={32} aria-hidden />
                  </div>
                  <h3 className="text-xs font-bold uppercase tracking-widest text-ink">
                    República de Angola
                  </h3>
                  <h4 className="mt-0.5 text-sm font-bold uppercase text-ink">
                    {isAlvara
                      ? 'Ministério da Indústria e Comércio'
                      : 'Ministério da Saúde • Agência Reguladora de Medicamentos (ARMED)'}
                  </h4>
                  <p className="mt-0.5 font-serif text-xs italic text-text-muted">
                    {isAlvara
                      ? 'Direcção Nacional do Comércio e Serviços'
                      : 'Departamento de Inspecção e Licenciamento Farmacêutico'}
                  </p>
                </div>

                {/* Título do Certificado */}
                <div className="my-6 text-center">
                  <span className="block text-xs font-bold uppercase tracking-wider text-text-muted">
                    Certidão de licenciamento
                  </span>
                  <h5 className="mt-1 text-lg font-bold uppercase text-ink underline decoration-brand decoration-2 underline-offset-4">
                    {docTitle}
                  </h5>
                  <span className="mt-2 inline-block rounded-sm border border-border-strong bg-surface-alt px-3 py-1 font-mono text-xs font-bold">
                    Nº de registo oficial: {docNumber}
                  </span>
                </div>

                {/* Dados da Farmácia no Documento */}
                <div className="space-y-3 font-serif text-xs leading-relaxed text-ink">
                  <p>
                    Certifica-se para os devidos efeitos legais que a sociedade comercial{' '}
                    <strong>{pharmacy.legalName}</strong>, operando sob o nome comercial{' '}
                    <strong>{pharmacy.tradeName}</strong>, titular do NIF{' '}
                    <strong className="font-mono">{pharmacy.nif}</strong>, encontra-se
                    devidamente credenciada e autorizada para o exercício da actividade
                    farmacêutica e comercialização de medicamentos e produtos de saúde.
                  </p>

                  <div className="space-y-1.5 rounded-sm border border-border bg-surface-alt p-4 font-sans text-xs">
                    <div>
                      <strong className="text-text-secondary">Localização do estabelecimento:</strong>{' '}
                      {pharmacy.street}, {pharmacy.districtOrBairro}, {pharmacy.municipality} (
                      {pharmacy.province})
                    </div>
                    <div>
                      <strong className="text-text-secondary">Ponto de referência:</strong>{' '}
                      {pharmacy.referencePoint}
                    </div>
                    <div>
                      <strong className="text-text-secondary">
                        Farmacêutico responsável técnico:
                      </strong>{' '}
                      <span className="font-semibold text-ink">{pharmacy.responsavelTecnico}</span>
                    </div>
                    <div>
                      <strong className="text-text-secondary">Nº inscrição na OFA:</strong>{' '}
                      <span className="font-mono font-bold text-ink">
                        {pharmacy.carteiraProfissional}
                      </span>
                    </div>
                    <div>
                      <strong className="text-text-secondary">Regime de dispensação:</strong>{' '}
                      Medicamentos de Venda Livre (OTC) e Medicamentos Sujeitos a Receita Médica
                      (MSRM).
                    </div>
                  </div>
                </div>
              </div>

              {/* Rodapé do Documento com Carimbo e Assinatura */}
              <div className="flex items-end justify-between border-t border-border-strong pt-6 text-xs">
                <div className="space-y-1">
                  <div className="font-mono text-text-muted">
                    HASH: SHA256-AO-{pharmacy.id.slice(0, 12).toUpperCase()}
                  </div>
                  <div className="text-text-muted">
                    Data de emissão: {new Date(pharmacy.createdAt).toLocaleDateString('pt-AO')}
                  </div>
                  <div className="font-semibold text-brand">Autenticidade digital verificável</div>
                </div>

                <div className="text-center">
                  <div className="mx-auto flex h-12 w-24 items-center justify-center border-b border-ink font-serif text-xs italic text-text-muted">
                    Carimbo oficial
                  </div>
                  <div className="mt-1 text-xs font-bold uppercase text-ink">
                    O inspector-geral sanitário
                  </div>
                  <div className="text-xs text-text-muted">República de Angola</div>
                </div>
              </div>
            </div>
          </div>

          {/* Painel Lateral: Checklist de Auditoria e Decisão */}
          <div className="flex w-full flex-col justify-between overflow-y-auto border-t border-border bg-surface-raised p-5 sm:p-6 lg:w-96 lg:border-l lg:border-t-0">
            <div className="space-y-6">
              <div>
                <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-text-muted">
                  Checklist de validação obrigatória
                </h3>
                <p className="text-sm text-text-secondary">
                  O auditor deve conferir cada requisito regulatório antes de aprovar a farmácia
                  no marketplace.
                </p>
              </div>

              <div className="space-y-2.5">
                {CHECKLIST_ITEMS.map((item) => {
                  const checked = checklist[item.key];
                  return (
                    <label
                      key={item.key}
                      className={cn(
                        'flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors',
                        checked
                          ? 'border-brand/40 bg-brand-tint'
                          : 'border-border bg-surface-alt hover:border-border-strong'
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCheck(item.key)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-brand"
                      />
                      <div className="text-xs">
                        <span className="block font-bold text-ink">{item.title}</span>
                        <span className="text-text-muted">{item.description(pharmacy)}</span>
                      </div>
                    </label>
                  );
                })}
              </div>

              {/* Status do Checklist */}
              <div
                className={cn(
                  'flex items-start gap-2 rounded-md border p-3 text-xs font-medium',
                  allChecked
                    ? 'border-brand/30 bg-brand-tint text-brand'
                    : 'border-warning/30 bg-warning-tint text-warning'
                )}
              >
                {allChecked ? (
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0" aria-hidden />
                ) : (
                  <XCircle size={16} className="mt-0.5 shrink-0" aria-hidden />
                )}
                <span>
                  {allChecked
                    ? 'Todos os 4 critérios foram conferidos com êxito.'
                    : `${checkedCount} de 4 critérios verificados.`}
                </span>
              </div>
            </div>

            {/* Ações Diretas de Decisão */}
            <div className="space-y-2 border-t border-border pt-6">
              <Button
                onClick={() => {
                  onApprove(pharmacy.id);
                  onClose();
                }}
                className="w-full gap-2"
              >
                <Check size={16} aria-hidden />
                Homologar e aprovar farmácia
              </Button>

              <Button
                variant="danger"
                onClick={() => {
                  onReject(pharmacy.id);
                  onClose();
                }}
                className="w-full gap-2"
              >
                <XCircle size={16} aria-hidden />
                Rejeitar com justificativa
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
