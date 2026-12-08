'use client';

// ==============================================================================
// CasaFarma - Painel Interativo de Moderação e Auditoria de Farmácias
// ==============================================================================

import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileSearch,
  FileText,
  Package,
  Search,
  ShieldCheck,
  ShieldOff,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { DbOrder, DbPharmacyProfile } from '@/lib/db';
import {
  approvePharmacyAction,
  rejectPharmacyAction,
  suspendPharmacyAction,
} from '@/app/actions/auth';
import DocumentViewerModal from './DocumentViewerModal';
import RejectionModal from './RejectionModal';
import { ANGOLA_PROVINCES } from '@/lib/auth/constants';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { OrderStatusBadge } from '@/components/ui/OrderStatusBadge';
import { Select } from '@/components/ui/Select';
import { cn } from '@/lib/utils/cn';
import { formatDate, formatKz } from '@/lib/utils/format';

type OrderWithPharmacy = DbOrder & { pharmacy?: DbPharmacyProfile };

interface Props {
  initialPharmacies: DbPharmacyProfile[];
  initialOrders: OrderWithPharmacy[];
  totalUsers: number;
  totalProducts: number;
  adminName: string;
}

type AdminSection = 'PHARMACIES' | 'ORDERS';
type FilterTab = 'PENDING' | 'ALL' | 'APPROVED' | 'REJECTED';

const FILTER_TABS: { id: FilterTab; label: string; Icon: React.ElementType }[] = [
  { id: 'PENDING', label: 'Pendentes', Icon: Clock },
  { id: 'ALL', label: 'Todas', Icon: ClipboardList },
  { id: 'APPROVED', label: 'Aprovadas', Icon: CheckCircle2 },
  { id: 'REJECTED', label: 'Rejeitadas', Icon: XCircle },
];

export default function AdminDashboardClient({
  initialPharmacies,
  initialOrders,
  totalUsers,
  totalProducts,
  adminName,
}: Props) {
  const [adminSection, setAdminSection] = useState<AdminSection>('PHARMACIES');
  const [pharmacies, setPharmacies] = useState<DbPharmacyProfile[]>(initialPharmacies);
  const [activeTab, setActiveTab] = useState<FilterTab>('PENDING');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedProvince, setSelectedProvince] = useState<string>('ALL');
  const [orderRxFilter, setOrderRxFilter] = useState<'ALL' | 'MSRM' | 'PENDING_RX'>('ALL');

  // Controle do Modal de Documentos
  const [viewingPharmacy, setViewingPharmacy] = useState<DbPharmacyProfile | null>(null);
  const [isViewerOpen, setIsViewerOpen] = useState(false);

  // Controle do Modal de Rejeição
  const [rejectingPharmacy, setRejectingPharmacy] = useState<DbPharmacyProfile | null>(null);
  const [isRejectOpen, setIsRejectOpen] = useState(false);

  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(
    null
  );

  // Cálculos de KPIs em tempo real
  const pendingCount = pharmacies.filter((p) => p.statusVerificacao === 'PENDING').length;
  const approvedCount = pharmacies.filter((p) => p.statusVerificacao === 'APPROVED').length;
  const rejectedCount = pharmacies.filter(
    (p) => p.statusVerificacao === 'REJECTED' || p.statusVerificacao === 'SUSPENDED'
  ).length;

  // Filtragem da Lista
  const filteredPharmacies = pharmacies.filter((p) => {
    if (activeTab === 'PENDING' && p.statusVerificacao !== 'PENDING') return false;
    if (activeTab === 'APPROVED' && p.statusVerificacao !== 'APPROVED') return false;
    if (
      activeTab === 'REJECTED' &&
      p.statusVerificacao !== 'REJECTED' &&
      p.statusVerificacao !== 'SUSPENDED'
    )
      return false;

    if (selectedProvince !== 'ALL' && p.province !== selectedProvince) return false;

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const matchName = p.tradeName.toLowerCase().includes(q);
      const matchLegal = p.legalName.toLowerCase().includes(q);
      const matchNif = p.nif.toLowerCase().includes(q);
      const matchRt = p.responsavelTecnico.toLowerCase().includes(q);
      const matchMunicipality = p.municipality.toLowerCase().includes(q);
      return matchName || matchLegal || matchNif || matchRt || matchMunicipality;
    }

    return true;
  });

  const tabCounts: Record<FilterTab, number> = {
    PENDING: pendingCount,
    ALL: pharmacies.length,
    APPROVED: approvedCount,
    REJECTED: rejectedCount,
  };

  // Ação de Aprovação
  const handleApprove = async (id: string) => {
    setLoadingId(id);
    setFeedback(null);
    try {
      const res = await approvePharmacyAction(id);
      if (res.success) {
        setPharmacies((prev) =>
          prev.map((p) =>
            p.id === id
              ? {
                  ...p,
                  statusVerificacao: 'APPROVED',
                  verifiedAt: new Date(),
                  rejectionReason: undefined,
                }
              : p
          )
        );
        setFeedback({ text: res.message || 'Farmácia aprovada com sucesso.', type: 'success' });
      } else {
        setFeedback({ text: res.message || 'Erro ao homologar farmácia.', type: 'error' });
      }
    } catch {
      setFeedback({ text: 'Falha na comunicação ao aprovar farmácia.', type: 'error' });
    } finally {
      setLoadingId(null);
    }
  };

  // Ação de Rejeição ou Suspensão
  const handleConfirmReject = async (id: string, reason: string) => {
    const target = pharmacies.find((p) => p.id === id);
    const isSuspension = target?.statusVerificacao === 'APPROVED';

    setLoadingId(id);
    setFeedback(null);
    try {
      const res = isSuspension
        ? await suspendPharmacyAction(id, reason)
        : await rejectPharmacyAction(id, reason);

      const newStatus = isSuspension ? 'SUSPENDED' : 'REJECTED';

      if (res.success) {
        setPharmacies((prev) =>
          prev.map((p) =>
            p.id === id
              ? {
                  ...p,
                  statusVerificacao: newStatus,
                  rejectionReason: reason,
                  verifiedAt: new Date(),
                }
              : p
          )
        );
        setFeedback({
          text:
            res.message ||
            (isSuspension ? 'Farmácia suspensa.' : 'Farmácia indeferida com sucesso.'),
          type: 'success',
        });
      } else {
        setFeedback({ text: res.message || 'Erro ao processar decisão.', type: 'error' });
      }
    } catch {
      setFeedback({ text: 'Falha na comunicação ao atualizar estado da farmácia.', type: 'error' });
    } finally {
      setLoadingId(null);
    }
  };

  const openDocumentViewer = (pharm: DbPharmacyProfile) => {
    setViewingPharmacy(pharm);
    setIsViewerOpen(true);
  };

  const openRejectModal = (pharm: DbPharmacyProfile) => {
    setRejectingPharmacy(pharm);
    setIsRejectOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Notificação Toast */}
      {feedback && (
        <Alert
          tone={feedback.type === 'success' ? 'success' : 'danger'}
          icon={
            feedback.type === 'success' ? (
              <CheckCircle2 size={18} aria-hidden />
            ) : (
              <AlertTriangle size={18} aria-hidden />
            )
          }
          className="items-start"
        >
          <div className="flex items-start justify-between gap-3">
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Fechar mensagem"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-current hover:bg-surface-raised/60"
            >
              <X size={16} aria-hidden />
            </button>
          </div>
        </Alert>
      )}

      {/* Métricas Rápidas (KPI Cards) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-text-muted">
              Farmácias ativas
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-tint text-brand">
              <Building2 size={16} aria-hidden />
            </span>
          </div>
          <div className="mt-2 text-3xl font-bold tabular-nums text-ink">{approvedCount}</div>
          <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-brand">
            <CheckCircle2 size={12} aria-hidden />
            Licenciadas e autorizadas
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-warning">
              Pendentes de validação
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-warning-tint text-warning">
              <Clock size={16} aria-hidden />
            </span>
          </div>
          <div className="mt-2 text-3xl font-bold tabular-nums text-warning">{pendingCount}</div>
          <div className="mt-2 text-xs font-medium text-warning">
            {pendingCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 font-bold">
                <AlertTriangle size={12} aria-hidden />
                Ação imediata necessária do auditor
              </span>
            ) : (
              'Nenhuma pendência na fila'
            )}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-text-muted">
              Total de utilizadores
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-info/10 text-info">
              <Users size={16} aria-hidden />
            </span>
          </div>
          <div className="mt-2 text-3xl font-bold tabular-nums text-ink">{totalUsers}</div>
          <div className="mt-2 text-xs font-medium text-text-muted">
            Utentes, farmácias e fiscais
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-text-muted">
              Medicamentos no catálogo
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-tint text-brand">
              <Package size={16} aria-hidden />
            </span>
          </div>
          <div className="mt-2 text-3xl font-bold tabular-nums text-ink">{totalProducts}</div>
          <div className="mt-2 text-xs font-medium text-text-muted">Itens controlados e OTC</div>
        </Card>
      </div>

      {/* Alternador de Módulos Administrativos */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        <button
          type="button"
          aria-pressed={adminSection === 'PHARMACIES'}
          onClick={() => setAdminSection('PHARMACIES')}
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-md px-4 text-sm font-medium transition-colors',
            adminSection === 'PHARMACIES'
              ? 'bg-brand text-surface'
              : 'border border-border bg-surface-raised text-text-secondary hover:bg-surface-alt'
          )}
        >
          <Building2 size={16} aria-hidden />
          Homologação de farmácias
          {pendingCount > 0 && (
            <span className="rounded-sm bg-warning px-1.5 py-0.5 text-xs font-bold text-surface">
              {pendingCount}
            </span>
          )}
        </button>

        <button
          type="button"
          aria-pressed={adminSection === 'ORDERS'}
          onClick={() => setAdminSection('ORDERS')}
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-md px-4 text-sm font-medium transition-colors',
            adminSection === 'ORDERS'
              ? 'bg-brand text-surface'
              : 'border border-border bg-surface-raised text-text-secondary hover:bg-surface-alt'
          )}
        >
          <FileSearch size={16} aria-hidden />
          Auditoria de encomendas e receitas MSRM
          <span className="rounded-sm bg-surface/20 px-1.5 py-0.5 text-xs font-bold">
            {initialOrders.length}
          </span>
        </button>
      </div>

      {/* Seção Principal de Moderação */}
      {adminSection === 'PHARMACIES' ? (
        <Card className="overflow-hidden p-0">
          {/* Barra de Filtros e Busca */}
          <div className="space-y-4 border-b border-border p-5 sm:p-6">
            <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-lg font-bold tracking-tight text-ink">
                  Fila de homologação regulatória de farmácias
                </h2>
                <p className="mt-0.5 text-sm text-text-muted">
                  Auditoria de conformidade de alvarás comerciais e licenças sanitárias expedidas
                  pelo MINSA/ARMED.
                </p>
              </div>

              <span className="text-xs text-text-muted">
                Auditor em sessão: <strong className="text-ink">{adminName}</strong>
              </span>
            </div>

            {/* Abas e Controles de Pesquisa */}
            <div className="flex flex-col items-stretch justify-between gap-3 pt-2 lg:flex-row lg:items-center">
              {/* Abas de Status */}
              <div className="flex overflow-x-auto rounded-md border border-border bg-surface-alt p-1">
                {FILTER_TABS.map((tab) => {
                  const Icon = tab.Icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        'inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm px-3 text-xs font-medium transition-colors',
                        active
                          ? 'bg-brand text-surface'
                          : 'text-text-secondary hover:text-ink'
                      )}
                    >
                      <Icon size={13} aria-hidden />
                      <span>{tab.label}</span>
                      <span
                        className={cn(
                          'rounded-sm px-1.5 py-0.5 font-mono text-xs',
                          active ? 'bg-surface/20' : 'bg-surface-alt text-text-muted'
                        )}
                      >
                        {tabCounts[tab.id]}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Inputs de Pesquisa e Filtro de Província */}
              <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
                <div className="relative w-full sm:w-64">
                  <Search
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
                    aria-hidden
                  />
                  <input
                    type="search"
                    aria-label="Buscar farmácia"
                    placeholder="Buscar farmácia, NIF, RT…"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="h-11 w-full rounded-md border border-border bg-surface-alt pl-9 pr-3 text-base text-ink outline-none placeholder:text-text-muted focus:border-brand focus:bg-surface-raised"
                  />
                </div>

                <div className="w-full sm:w-48">
                  <Select
                    label="Província"
                    value={selectedProvince}
                    onChange={(e) => setSelectedProvince(e.target.value)}
                    className="h-11 text-base"
                  >
                    <option value="ALL">Todas as províncias</option>
                    {ANGOLA_PROVINCES.map((prov) => (
                      <option key={prov} value={prov}>
                        {prov}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            </div>
          </div>

          {/* 1. Tabela de Listagem de Farmácias */}
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-left text-sm">
              <thead className="bg-surface-alt text-xs font-bold uppercase tracking-wider text-text-secondary">
                <tr>
                  <th className="px-6 py-3.5">Farmácia &amp; NIF</th>
                  <th className="px-4 py-3.5">Localização em Angola</th>
                  <th className="px-4 py-3.5">Responsável técnico (OFA)</th>
                  <th className="px-4 py-3.5">Documentação sanitária</th>
                  <th className="px-4 py-3.5">Data registo</th>
                  <th className="px-4 py-3.5">Estado</th>
                  <th className="px-6 py-3.5 text-right">Ações de moderação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-surface-raised">
                {filteredPharmacies.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-sm text-text-muted">
                      Nenhuma farmácia encontrada para os critérios selecionados.
                    </td>
                  </tr>
                ) : (
                  filteredPharmacies.map((pharm) => {
                    const isPending = pharm.statusVerificacao === 'PENDING';
                    const isApproved = pharm.statusVerificacao === 'APPROVED';
                    const isRejected =
                      pharm.statusVerificacao === 'REJECTED' ||
                      pharm.statusVerificacao === 'SUSPENDED';

                    return (
                      <tr
                        key={pharm.id}
                        className={cn(
                          'transition-colors hover:bg-surface-alt/80',
                          isPending && 'bg-warning-tint/20'
                        )}
                      >
                        {/* Farmácia & NIF */}
                        <td className="px-6 py-4">
                          <div className="text-sm font-bold text-ink">{pharm.tradeName}</div>
                          <div className="text-xs text-text-muted">{pharm.legalName}</div>
                          <div className="mt-0.5 font-mono text-xs font-bold text-text-secondary">
                            NIF: {pharm.nif}
                          </div>
                        </td>

                        {/* Localização */}
                        <td className="px-4 py-4 text-text-secondary">
                          <div className="font-semibold">{pharm.province}</div>
                          <div className="text-xs text-text-muted">
                            {pharm.municipality} • {pharm.districtOrBairro}
                          </div>
                        </td>

                        {/* RT e OFA */}
                        <td className="px-4 py-4">
                          <div className="font-semibold text-ink">{pharm.responsavelTecnico}</div>
                          <span className="mt-0.5 inline-block rounded-sm border border-info/30 bg-info/10 px-1.5 py-0.5 font-mono text-xs text-info">
                            {pharm.carteiraProfissional}
                          </span>
                        </td>

                        {/* Documentação com Links Rápidos */}
                        <td className="space-y-1 px-4 py-4">
                          <button
                            type="button"
                            onClick={() => openDocumentViewer(pharm)}
                            className="block min-h-8 text-left text-xs font-medium text-brand hover:underline"
                          >
                            Licença: <span className="font-mono">{pharm.licencaMinsaNumber}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openDocumentViewer(pharm)}
                            className="block min-h-8 text-left text-xs font-medium text-text-secondary hover:text-ink hover:underline"
                          >
                            Alvará: <span className="font-mono">{pharm.alvaraComercialNumber}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openDocumentViewer(pharm)}
                            className="mt-0.5 inline-flex min-h-8 items-center gap-1 rounded-sm border border-info/30 bg-info/10 px-2 text-xs font-medium text-info transition-colors hover:bg-info/20"
                          >
                            Inspecionar documentos
                            <ArrowRight size={12} aria-hidden />
                          </button>
                        </td>

                        {/* Data de Registo */}
                        <td className="whitespace-nowrap px-4 py-4 text-xs font-medium text-text-muted">
                          {formatDate(pharm.createdAt)}
                        </td>

                        {/* Estado */}
                        <td className="px-4 py-4">
                          <Badge
                            tone={isApproved ? 'brand' : isPending ? 'warning' : 'danger'}
                            size="sm"
                            icon={
                              isApproved ? (
                                <CheckCircle2 size={12} aria-hidden />
                              ) : isPending ? (
                                <Clock size={12} aria-hidden />
                              ) : (
                                <XCircle size={12} aria-hidden />
                              )
                            }
                          >
                            {pharm.statusVerificacao}
                          </Badge>
                          {pharm.rejectionReason && (
                            <span
                              className="mt-1 block max-w-[150px] cursor-pointer truncate text-xs text-danger"
                              title={pharm.rejectionReason}
                            >
                              Motivo: {pharm.rejectionReason}
                            </span>
                          )}
                        </td>

                        {/* 3. Ações de Moderação */}
                        <td className="whitespace-nowrap px-6 py-4 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            {isPending && (
                              <>
                                <Button
                                  onClick={() => handleApprove(pharm.id)}
                                  disabled={loadingId === pharm.id}
                                  className="gap-1.5 px-3 text-sm"
                                >
                                  <CheckCircle2 size={14} aria-hidden />
                                  {loadingId === pharm.id ? 'A processar…' : 'Aprovar'}
                                </Button>
                                <Button
                                  variant="secondary"
                                  onClick={() => openRejectModal(pharm)}
                                  disabled={loadingId === pharm.id}
                                  className="gap-1.5 px-3 text-sm border-danger/30 text-danger hover:bg-danger-tint"
                                >
                                  <XCircle size={14} aria-hidden />
                                  Rejeitar
                                </Button>
                              </>
                            )}

                            {isApproved && (
                              <Button
                                variant="ghost"
                                onClick={() => openRejectModal(pharm)}
                                disabled={loadingId === pharm.id}
                                title="Revogar homologação ou suspender licença"
                                className="gap-1.5 px-3 text-sm text-text-muted hover:bg-danger-tint hover:text-danger"
                              >
                                <ShieldOff size={14} aria-hidden />
                                Suspender
                              </Button>
                            )}

                            {isRejected && (
                              <Button
                                variant="secondary"
                                onClick={() => handleApprove(pharm.id)}
                                disabled={loadingId === pharm.id}
                                className="gap-1.5 px-3 text-sm"
                              >
                                <ShieldCheck size={14} aria-hidden />
                                Reconsiderar
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        /* Módulo de Auditoria de Encomendas e Receitas Controladas (ARMED/MINSA) */
        <Card className="overflow-hidden p-0">
          <div className="flex flex-col items-start justify-between gap-4 border-b border-border p-5 sm:flex-row sm:items-center sm:p-6">
            <div>
              <h2 className="text-lg font-bold tracking-tight text-ink">
                Monitorização nacional de encomendas &amp; receitas (ARMED)
              </h2>
              <p className="mt-0.5 text-sm text-text-muted">
                Supervisão em tempo real da dispensação de medicamentos sujeitos a receita médica
                em toda a rede.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(['ALL', 'MSRM', 'PENDING_RX'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={orderRxFilter === f}
                  onClick={() => setOrderRxFilter(f)}
                  className={cn(
                    'inline-flex min-h-11 items-center rounded-md px-3 text-xs font-medium transition-colors',
                    orderRxFilter === f
                      ? 'bg-brand text-surface'
                      : 'bg-surface-alt text-text-secondary hover:text-ink'
                  )}
                >
                  {f === 'ALL'
                    ? `Todas (${initialOrders.length})`
                    : f === 'MSRM'
                      ? `Com receita (${initialOrders.filter((o) => o.requiresPrescription).length})`
                      : `Receita pendente (${
                          initialOrders.filter(
                            (o) => o.requiresPrescription && o.prescriptionStatus === 'PENDING_VALIDATION'
                          ).length
                        })`}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-left text-sm">
              <thead className="bg-surface-alt text-xs font-bold uppercase tracking-wider text-text-secondary">
                <tr>
                  <th className="px-6 py-3.5">Pedido</th>
                  <th className="px-4 py-3.5">Farmácia vendedora</th>
                  <th className="px-4 py-3.5">Utente &amp; destino</th>
                  <th className="px-4 py-3.5">Controlo receita (MSRM)</th>
                  <th className="px-4 py-3.5">Pagamento (AOA)</th>
                  <th className="px-6 py-3.5 text-right">Estado logístico</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-surface-raised">
                {initialOrders
                  .filter((o) => {
                    if (orderRxFilter === 'MSRM') return o.requiresPrescription;
                    if (orderRxFilter === 'PENDING_RX') {
                      return (
                        o.requiresPrescription &&
                        o.prescriptionStatus === 'PENDING_VALIDATION'
                      );
                    }
                    return true;
                  })
                  .map((ord) => (
                    <tr key={ord.id} className="transition-colors hover:bg-surface-alt/80">
                      <td className="px-6 py-4">
                        <div className="font-mono font-bold text-ink">#{ord.orderNumber}</div>
                        <div className="text-xs text-text-muted">
                          {new Date(ord.createdAt).toLocaleString('pt-AO')}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="font-bold text-ink">
                          {ord.pharmacy?.tradeName || ord.pharmacyId}
                        </div>
                        <div className="font-mono text-xs text-text-muted">
                          {ord.pharmacy?.licencaMinsaNumber || ''}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="font-semibold text-ink">{ord.customerName}</div>
                        <div className="text-xs text-text-muted">
                          {ord.shippingMunicipality}, {ord.shippingProvince}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        {ord.requiresPrescription ? (
                          <div className="space-y-0.5">
                            <Badge
                              tone={
                                ord.prescriptionStatus === 'APPROVED'
                                  ? 'brand'
                                  : ord.prescriptionStatus === 'REJECTED'
                                    ? 'danger'
                                    : 'warning'
                              }
                              size="sm"
                              icon={<FileText size={12} aria-hidden />}
                            >
                              {ord.prescriptionStatus || 'PENDING_VALIDATION'}
                            </Badge>
                            {ord.prescriptionValidatedBy && (
                              <div className="text-xs text-text-muted">
                                RT: {ord.prescriptionValidatedBy}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs font-bold text-text-muted">
                            OTC (venda livre)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <div className="font-bold text-ink">{formatKz(ord.totalAmount)}</div>
                        <div className="text-xs text-text-muted">
                          {ord.paymentMethod} •{' '}
                          {ord.paymentDetails?.isPaid ? 'Pago' : 'Pendente'}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end">
                          <OrderStatusBadge status={ord.status} size="sm" />
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* 2. Visualizador de Documentos Modal */}
      <DocumentViewerModal
        isOpen={isViewerOpen}
        onClose={() => setIsViewerOpen(false)}
        pharmacy={viewingPharmacy}
        onApprove={handleApprove}
        onReject={(id) => {
          setIsViewerOpen(false);
          const pharm = pharmacies.find((p) => p.id === id);
          if (pharm) openRejectModal(pharm);
        }}
      />

      {/* Modal de Rejeição Fundamentada */}
      <RejectionModal
        isOpen={isRejectOpen}
        onClose={() => setIsRejectOpen(false)}
        pharmacy={rejectingPharmacy}
        onConfirmReject={handleConfirmReject}
      />
    </div>
  );
}
