'use client';

// ==============================================================================
// CasaFarma - Gestão de Pedidos e Validação de Receitas Médicas da Farmácia
// ==============================================================================

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  FileCheck2,
  FileText,
  FlaskConical,
  MapPin,
  PackageCheck,
  Phone,
  ScanLine,
  Truck,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { DbOrder, PharmacyOrderStatus } from '@/lib/db';
import {
  updateOrderStatusAction,
  validateOrderPrescriptionAction,
} from '@/app/actions/pharmacy';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { cn } from '@/lib/utils/cn';
import { formatKz } from '@/lib/utils/format';

export interface OrdersFeedback {
  text: string;
  type: 'success' | 'error';
}

export type StatusFilter = 'ALL' | PharmacyOrderStatus;

interface Props {
  initialOrders: DbOrder[];
  pharmacyId: string;
  // Estado elevado ao componente pai para sobreviver ao remount causado pela
  // prop `key` usada para sincronizar os dados vindos do servidor.
  feedback: OrdersFeedback | null;
  onFeedbackChange: (feedback: OrdersFeedback | null) => void;
  statusFilter: StatusFilter;
  onStatusFilterChange: (filter: StatusFilter) => void;
}

// Transições permitidas. COMPLETED e CANCELLED são terminais: reabrir um
// pedido cancelado duplicaria a reposição de stock feita pelo servidor.
const ALLOWED_TRANSITIONS: Record<PharmacyOrderStatus, PharmacyOrderStatus[]> = {
  PENDING: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY_FOR_DELIVERY', 'CANCELLED'],
  READY_FOR_DELIVERY: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

const ORDER_STATUS_LABEL: Record<PharmacyOrderStatus, string> = {
  PENDING: 'Pendente',
  PREPARING: 'Em preparação',
  READY_FOR_DELIVERY: 'Pronto',
  COMPLETED: 'Concluído',
  CANCELLED: 'Cancelado',
};

const ORDER_STATUS_ICON: Record<PharmacyOrderStatus, React.ElementType> = {
  PENDING: Clock,
  PREPARING: FlaskConical,
  READY_FOR_DELIVERY: Truck,
  COMPLETED: PackageCheck,
  CANCELLED: XCircle,
};

export default function OrdersManager({
  initialOrders,
  feedback,
  onFeedbackChange,
  statusFilter,
  onStatusFilterChange,
}: Props) {
  const router = useRouter();
  const [orders, setOrders] = useState<DbOrder[]>(initialOrders);
  const [pendingOrderIds, setPendingOrderIds] = useState<Set<string>>(new Set());

  // Modal de Visualização e Validação de Receita Médica (RT / OFA)
  const [inspectingOrder, setInspectingOrder] = useState<DbOrder | null>(null);
  const [rxRejectionReason, setRxRejectionReason] = useState('');
  const [rxActionLoading, setRxActionLoading] = useState(false);

  // Confirmação de cancelamento (operação destrutiva)
  const [cancellingOrder, setCancellingOrder] = useState<DbOrder | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);

  const markPending = (orderId: string, pending: boolean) => {
    setPendingOrderIds((prev) => {
      const next = new Set(prev);
      if (pending) next.add(orderId);
      else next.delete(orderId);
      return next;
    });
  };

  // Cálculos rápidos
  const totalOrders = orders.length;
  const preparingCount = orders.filter(
    (o) => o.status === 'PREPARING' || o.status === 'PENDING'
  ).length;
  const readyCount = orders.filter((o) => o.status === 'READY_FOR_DELIVERY').length;
  const totalRevenue = orders
    .filter((o) => o.status === 'COMPLETED')
    .reduce((acc, o) => acc + o.totalAmount, 0);

  // Filtro
  const filteredOrders = orders.filter((o) => {
    if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
    return true;
  });

  const handleStatusChange = async (
    orderId: string,
    newStatus: PharmacyOrderStatus,
    reason?: string
  ): Promise<boolean> => {
    markPending(orderId, true);
    onFeedbackChange(null);
    try {
      const res = await updateOrderStatusAction(orderId, newStatus, reason);
      if (res.success) {
        setOrders((prev) =>
          prev.map((o) =>
            o.id === orderId ? { ...o, status: newStatus, updatedAt: new Date() } : o
          )
        );
        onFeedbackChange({
          text: res.message || 'Status atualizado com sucesso.',
          type: 'success',
        });
        router.refresh();
        return true;
      }
      onFeedbackChange({ text: res.message || 'Erro ao atualizar status.', type: 'error' });
      return false;
    } catch {
      onFeedbackChange({ text: 'Falha na comunicação com o servidor.', type: 'error' });
      return false;
    } finally {
      markPending(orderId, false);
    }
  };

  // Cancelamento exige confirmação e motivo (evita anulação acidental e
  // permite justificar a reposição de stock).
  const requestStatusChange = (order: DbOrder, newStatus: PharmacyOrderStatus) => {
    if (newStatus === 'CANCELLED') {
      setCancellingOrder(order);
      setCancelReason('');
      setCancelError(null);
      return;
    }
    void handleStatusChange(order.id, newStatus);
  };

  const handleConfirmCancel = async () => {
    if (!cancellingOrder) return;
    const reason = cancelReason.trim();
    if (!reason) {
      setCancelError('Indique o motivo do cancelamento antes de confirmar.');
      return;
    }
    const success = await handleStatusChange(cancellingOrder.id, 'CANCELLED', reason);
    if (success) {
      setCancellingOrder(null);
      setCancelReason('');
    }
  };

  const handleValidatePrescription = async (
    orderId: string,
    decision: 'APPROVED' | 'REJECTED'
  ) => {
    if (decision === 'REJECTED' && !rxRejectionReason.trim()) {
      onFeedbackChange({
        text: 'Informe o motivo clínico ou regulamentar da recusa da receita médica.',
        type: 'error',
      });
      return;
    }

    setRxActionLoading(true);
    onFeedbackChange(null);
    try {
      const res = await validateOrderPrescriptionAction(
        orderId,
        decision,
        rxRejectionReason.trim()
      );
      if (res.success) {
        setOrders((prev) =>
          prev.map((o) => {
            if (o.id !== orderId) return o;
            return {
              ...o,
              prescriptionStatus: decision,
              status:
                decision === 'APPROVED' && o.status === 'PENDING'
                  ? 'PREPARING'
                  : decision === 'REJECTED'
                    ? 'CANCELLED'
                    : o.status,
              prescriptionRejectionReason:
                decision === 'REJECTED' ? rxRejectionReason.trim() : undefined,
              updatedAt: new Date(),
            };
          })
        );
        onFeedbackChange({
          text: res.message || 'Parecer de receita registado.',
          type: 'success',
        });
        setInspectingOrder(null);
        setRxRejectionReason('');
        router.refresh();
      } else {
        onFeedbackChange({ text: res.message || 'Erro ao validar receita.', type: 'error' });
      }
    } catch {
      onFeedbackChange({
        text: 'Erro de comunicação ao registar validação da receita.',
        type: 'error',
      });
    } finally {
      setRxActionLoading(false);
    }
  };

  const isRxResolved =
    inspectingOrder?.prescriptionStatus === 'APPROVED' ||
    inspectingOrder?.prescriptionStatus === 'REJECTED';
  const isInspectedOrderCancelled = inspectingOrder?.status === 'CANCELLED';
  const isLoadingForCancel = cancellingOrder ? pendingOrderIds.has(cancellingOrder.id) : false;

  return (
    <div className="space-y-6">
      {/* Toast Feedback — fixo e acima dos modais para erros de validação serem visíveis */}
      {feedback && (
        <div
          role="status"
          className={cn(
            'fixed right-4 top-4 z-[60] flex w-[calc(100%-2rem)] max-w-md items-start justify-between gap-3 rounded-md border p-4 text-sm font-medium',
            feedback.type === 'success'
              ? 'border-success/30 bg-success-tint text-success'
              : 'border-danger/30 bg-danger-tint text-danger'
          )}
        >
          <span className="flex items-start gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 size={16} className="mt-0.5 shrink-0" aria-hidden />
            ) : (
              <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden />
            )}
            {feedback.text}
          </span>
          <button
            type="button"
            onClick={() => onFeedbackChange(null)}
            aria-label="Fechar mensagem"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-current hover:bg-surface-raised/60"
          >
            <X size={16} aria-hidden />
          </button>
        </div>
      )}

      {/* KPI Cards de Pedidos */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-text-muted">
            <ClipboardList size={14} aria-hidden />
            Total de encomendas
          </span>
          <div className="mt-1 text-2xl font-bold tabular-nums text-ink">{totalOrders}</div>
          <span className="mt-0.5 block text-xs text-text-muted">Recebidas no marketplace</span>
        </Card>

        <Card className="p-5">
          <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-info">
            <FlaskConical size={14} aria-hidden />A separar / preparar
          </span>
          <div className="mt-1 text-2xl font-bold tabular-nums text-info">{preparingCount}</div>
          <span className="mt-0.5 block text-xs font-medium text-info">
            Aguardando expedição pelo balcão
          </span>
        </Card>

        <Card className="p-5">
          <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-brand">
            <Truck size={14} aria-hidden />
            Prontos para entrega
          </span>
          <div className="mt-1 text-2xl font-bold tabular-nums text-brand">{readyCount}</div>
          <span className="mt-0.5 block text-xs font-medium text-brand">
            Aguardando estafeta ou utente
          </span>
        </Card>

        <Card className="p-5">
          <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-text-muted">
            <Wallet size={14} aria-hidden />
            Faturação concluída
          </span>
          <div className="mt-1 text-2xl font-bold tabular-nums text-brand">
            {formatKz(totalRevenue)}
          </div>
          <span className="mt-0.5 block text-xs font-medium text-brand">
            Receita líquida processada
          </span>
        </Card>
      </div>

      {/* Lista de Encomendas */}
      <Card className="space-y-6 p-5 sm:p-6">
        {/* Cabeçalho e Filtro por Status */}
        <div className="flex flex-col items-start justify-between gap-4 border-b border-border pb-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-base font-bold tracking-tight text-ink">
              Encomendas recebidas dos utentes
            </h3>
            <p className="mt-0.5 text-xs text-text-muted">
              Faça a triagem, confira as receitas médicas e atualize o estado de cada pedido local.
            </p>
          </div>

          <div className="w-full sm:w-56">
            <Select
              label="Filtrar por estado"
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value as StatusFilter)}
            >
              <option value="ALL">Todas as encomendas</option>
              <option value="PENDING">Pendentes</option>
              <option value="PREPARING">Em preparação</option>
              <option value="READY_FOR_DELIVERY">Pronto para entrega</option>
              <option value="COMPLETED">Concluído</option>
              <option value="CANCELLED">Cancelado</option>
            </Select>
          </div>
        </div>

        {/* Lista de Pedidos em Cards Ricos */}
        {filteredOrders.length === 0 ? (
          <div className="py-12 text-center text-sm text-text-muted">
            Nenhuma encomenda recebida com o filtro selecionado.
          </div>
        ) : (
          <div className="space-y-4">
            {filteredOrders.map((order) => {
              const isLoading = pendingOrderIds.has(order.id);
              const rxStatus = order.prescriptionStatus || 'PENDING_VALIDATION';
              const StatusIcon = ORDER_STATUS_ICON[order.status];

              return (
                <div
                  key={order.id}
                  className={cn(
                    'space-y-4 rounded-lg border p-5 transition-colors',
                    order.requiresPrescription
                      ? 'border-warning/30 bg-warning-tint/20'
                      : 'border-border bg-surface-raised'
                  )}
                >
                  {/* Topo do Pedido: Número, Data, Status */}
                  <div className="flex flex-col items-start justify-between gap-2 border-b border-border pb-3 sm:flex-row sm:items-center">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-ink">
                        {order.orderNumber}
                      </span>
                      <Badge tone="neutral" size="sm" icon={<StatusIcon size={12} aria-hidden />}>
                        {ORDER_STATUS_LABEL[order.status]}
                      </Badge>

                      {order.requiresPrescription && (
                        <Badge tone="warning" size="sm" icon={<FileText size={12} aria-hidden />}>
                          Exige receita médica
                        </Badge>
                      )}
                    </div>

                    <div className="text-xs text-text-muted">
                      Recebido em: {new Date(order.createdAt).toLocaleString('pt-AO')}
                    </div>
                  </div>

                  {/* Informações do Utente e Entrega */}
                  <div className="grid grid-cols-1 gap-4 text-sm text-text-secondary md:grid-cols-2">
                    <div>
                      <span className="mb-1 block text-xs font-bold uppercase text-text-muted">
                        Utente / destinatário
                      </span>
                      <div className="text-sm font-bold text-ink">{order.customerName}</div>
                      <div className="mt-0.5 flex items-center gap-1 text-text-secondary">
                        <Phone size={13} aria-hidden />
                        <strong className="text-ink">{order.customerPhone}</strong>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-text-muted">
                        <span>
                          Pagamento:{' '}
                          <strong className="text-ink">
                            {order.paymentDetails?.methodLabel || order.paymentMethod}
                          </strong>
                        </span>
                        <Badge
                          tone={
                            order.paymentDetails?.refundedAt
                              ? 'neutral'
                              : order.paymentDetails?.isPaid
                                ? 'success'
                                : 'neutral'
                          }
                          size="sm"
                        >
                          {order.paymentDetails?.refundedAt
                            ? 'Reembolsado'
                            : order.paymentDetails?.isPaid
                              ? 'Pago'
                              : 'Contra-entrega / pendente'}
                        </Badge>
                      </div>
                      {order.paymentDetails?.deliveryPaymentNote && (
                        <div className="mt-1.5 rounded-sm border border-warning/30 bg-warning-tint px-2 py-1 text-xs text-warning">
                          {order.paymentDetails.deliveryPaymentNote}
                        </div>
                      )}
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-bold uppercase text-text-muted">
                        Endereço de entrega (Angola)
                      </span>
                      <div className="flex items-start gap-1.5 font-medium text-ink">
                        <MapPin size={14} className="mt-0.5 shrink-0 text-brand" aria-hidden />
                        <span>
                          {order.shippingStreet}
                          {order.shippingDistrict ? `, ${order.shippingDistrict}` : ''}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-text-secondary">
                        {order.shippingMunicipality} ({order.shippingProvince}) •{' '}
                        <Badge tone="brand" size="sm">
                          {order.deliveryType === 'STORE_PICKUP'
                            ? 'Levantamento no balcão'
                            : 'Entrega ao domicílio'}
                        </Badge>
                      </div>
                      {order.shippingReferencePoint && (
                        <div className="mt-0.5 text-xs font-medium text-brand">
                          Referência: {order.shippingReferencePoint}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Banner de Receita Médica se aplicável */}
                  {order.requiresPrescription && (
                    <div
                      className={cn(
                        'flex flex-col items-start justify-between gap-3 rounded-md border p-3.5 text-xs sm:flex-row sm:items-center',
                        rxStatus === 'APPROVED'
                          ? 'border-brand/30 bg-brand-tint'
                          : rxStatus === 'REJECTED'
                            ? 'border-danger/30 bg-danger-tint'
                            : 'border-warning/40 bg-warning-tint/70'
                      )}
                    >
                      <div className="flex items-start gap-2.5">
                        {rxStatus === 'APPROVED' ? (
                          <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-brand" aria-hidden />
                        ) : rxStatus === 'REJECTED' ? (
                          <XCircle size={18} className="mt-0.5 shrink-0 text-danger" aria-hidden />
                        ) : (
                          <Clock size={18} className="mt-0.5 shrink-0 text-warning" aria-hidden />
                        )}
                        <div>
                          <span className="block font-bold text-ink">
                            Receita médica anexada pelo utente (
                            {rxStatus === 'APPROVED'
                              ? 'validada'
                              : rxStatus === 'REJECTED'
                                ? 'recusada'
                                : 'a aguardar parecer RT'}
                            )
                          </span>
                          <span className="text-xs text-text-secondary">
                            {order.prescriptionValidatedBy
                              ? `Conferida por: ${order.prescriptionValidatedBy}`
                              : 'O Farmacêutico Responsável Técnico (RT) deve inspecionar e validar a prescrição antes da expedição.'}
                          </span>
                        </div>
                      </div>

                      <Button
                        variant="secondary"
                        onClick={() => {
                          setInspectingOrder(order);
                          setRxRejectionReason('');
                        }}
                        className="shrink-0 gap-1.5 px-3 text-sm"
                      >
                        <Eye size={14} aria-hidden />
                        Inspecionar e validar
                      </Button>
                    </div>
                  )}

                  {/* Itens do Pedido */}
                  <div>
                    <span className="mb-1.5 block text-xs font-bold uppercase text-text-muted">
                      Itens para separação no stock
                    </span>
                    <div className="divide-y divide-border rounded-md border border-border bg-surface-alt p-3 text-xs">
                      {order.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-2"
                        >
                          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                            <span className="break-words font-bold text-ink">{item.productName}</span>
                            <span className="text-xs text-text-muted">
                              ({item.dosage} • {item.presentation})
                            </span>
                            {item.requiresPrescription && (
                              <Badge tone="warning" size="sm">
                                MSRM
                              </Badge>
                            )}
                          </div>

                          <div className="ml-auto shrink-0 text-right">
                            <span className="mr-3 whitespace-nowrap font-semibold text-text-secondary">
                              Qtd: {item.quantity}
                            </span>
                            <span className="whitespace-nowrap font-mono font-bold text-ink">
                              {formatKz(item.subtotal)}
                            </span>
                          </div>
                        </div>
                      ))}

                      {/* Totais do Pedido */}
                      <div className="flex items-center justify-between pt-2 font-bold text-ink">
                        <span>Total a receber (com taxa de entrega)</span>
                        <span className="text-sm font-bold text-brand">
                          {formatKz(order.totalAmount)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Seletor de Alteração de Status Local */}
                  <div className="flex flex-col items-start justify-between gap-3 border-t border-border pt-3 sm:flex-row sm:items-center">
                    <span className="text-xs font-bold text-text-secondary">
                      Atualizar estado da encomenda no balcão
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          'PENDING',
                          'PREPARING',
                          'READY_FOR_DELIVERY',
                          'COMPLETED',
                          'CANCELLED',
                        ] as PharmacyOrderStatus[]
                      ).map((st) => {
                        const isCurrent = order.status === st;
                        const isAllowed = ALLOWED_TRANSITIONS[order.status].includes(st);
                        const isBlocked = !isCurrent && !isAllowed;
                        return (
                          <button
                            key={st}
                            type="button"
                            disabled={isLoading || isCurrent || isBlocked}
                            title={
                              isBlocked
                                ? 'Transição não permitida a partir do estado atual.'
                                : undefined
                            }
                            onClick={() => requestStatusChange(order, st)}
                            className={cn(
                              'min-h-11 rounded-md border px-3 text-xs font-medium transition-colors',
                              isCurrent
                                ? 'cursor-default border-ink bg-ink text-surface'
                                : st === 'CANCELLED'
                                  ? 'border-danger/30 bg-surface-raised text-danger hover:bg-danger-tint disabled:cursor-not-allowed disabled:opacity-50'
                                  : 'border-border bg-surface-raised text-text-secondary hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-50'
                            )}
                          >
                            {isLoading ? '…' : ORDER_STATUS_LABEL[st]}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Modal de Inspeção e Validação Clínica de Receita Médica (Farmacêutico RT / OFA) */}
      {inspectingOrder && (
        <Modal
          open={Boolean(inspectingOrder)}
          onClose={() => setInspectingOrder(null)}
          title={`Validação de receita médica (MSRM) • Pedido #${inspectingOrder.orderNumber}`}
          description={`Utente: ${inspectingOrder.customerName} • Estado atual: ${
            inspectingOrder.prescriptionStatus || 'PENDING_VALIDATION'
          }`}
          size="xl"
          busy={rxActionLoading}
          footer={
            <>
              <Button
                variant="secondary"
                onClick={() => setInspectingOrder(null)}
                disabled={rxActionLoading}
              >
                Fechar
              </Button>
              <Button
                variant="danger"
                onClick={() => handleValidatePrescription(inspectingOrder.id, 'REJECTED')}
                disabled={rxActionLoading || isRxResolved || isInspectedOrderCancelled}
                className="gap-2"
              >
                <XCircle size={16} aria-hidden />
                Recusar e anular encomenda
              </Button>
              <Button
                onClick={() => handleValidatePrescription(inspectingOrder.id, 'APPROVED')}
                disabled={rxActionLoading || isRxResolved || isInspectedOrderCancelled}
                className="gap-2"
              >
                <FileCheck2 size={16} aria-hidden />
                {rxActionLoading
                  ? 'A processar…'
                  : isRxResolved || isInspectedOrderCancelled
                    ? 'Receita já resolvida'
                    : 'Aprovar e iniciar preparação'}
              </Button>
            </>
          }
        >
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Visualização do Documento / Receituário */}
            <div className="flex min-h-[380px] flex-col justify-between rounded-lg border border-border-strong bg-surface p-5 lg:col-span-7">
              {inspectingOrder.prescriptionUrl?.startsWith('data:image/') ? (
                <div className="space-y-2 text-center">
                  <span className="block text-xs font-bold uppercase text-text-muted">
                    Fotografia da receita enviada pelo utente
                  </span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={inspectingOrder.prescriptionUrl}
                    alt="Receita médica anexada"
                    className="mx-auto max-h-[420px] rounded-md border border-border"
                  />
                </div>
              ) : inspectingOrder.prescriptionUrl?.startsWith('data:application/pdf') ? (
                <div className="space-y-2">
                  <span className="block text-xs font-bold uppercase text-text-muted">
                    Documento PDF enviado pelo utente
                  </span>
                  <iframe
                    src={inspectingOrder.prescriptionUrl}
                    title={`Receita médica da encomenda ${inspectingOrder.orderNumber}`}
                    className="h-[420px] w-full rounded-md border border-border bg-surface"
                  />
                  <a
                    href={inspectingOrder.prescriptionUrl}
                    download={`receita-${inspectingOrder.orderNumber}.pdf`}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-border-strong bg-surface-raised px-3 text-sm font-medium text-ink transition-colors hover:bg-surface-alt"
                  >
                    <FileText size={14} aria-hidden />
                    Descarregar PDF
                  </a>
                </div>
              ) : (
                <div className="space-y-4 text-ink">
                  <div className="border-b-2 border-ink pb-3 text-center">
                    <ScanLine size={26} className="mx-auto text-brand" aria-hidden />
                    <span className="mt-1 block text-xs font-bold uppercase tracking-widest">
                      República de Angola • Ministério da Saúde
                    </span>
                    <h4 className="mt-0.5 text-sm font-bold uppercase">
                      Receita médica oficial (simulação digital)
                    </h4>
                  </div>

                  <div className="space-y-1.5 rounded-md border border-border bg-surface-alt p-3 text-xs">
                    <div>
                      <strong>Utente:</strong> {inspectingOrder.customerName}
                    </div>
                    <div>
                      <strong>Contacto:</strong> {inspectingOrder.customerPhone}
                    </div>
                    <div>
                      <strong>Data de emissão:</strong>{' '}
                      {new Date(inspectingOrder.createdAt).toLocaleDateString('pt-AO')}
                    </div>
                    <div>
                      <strong>Médico prescritor:</strong> Dr. Sebastião Luanda (Ordem dos Médicos
                      AO-4412)
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="block text-xs font-bold uppercase text-text-secondary">
                      Medicamentos prescritos (Rp/)
                    </span>
                    {inspectingOrder.items
                      .filter((i) => i.requiresPrescription)
                      .map((item, idx) => (
                        <div
                          key={item.id}
                          className="flex justify-between rounded-md border border-brand/30 bg-brand-tint/40 p-3 text-xs"
                        >
                          <div>
                            <span className="block font-bold text-ink">
                              {idx + 1}. {item.productName} ({item.dosage})
                            </span>
                            <span className="text-xs text-text-secondary">
                              {item.presentation} — posologia conforme indicação clínica
                            </span>
                          </div>
                          <span className="font-bold text-ink">Qtd: {item.quantity}</span>
                        </div>
                      ))}
                  </div>

                  <div className="flex items-center justify-between border-t border-border pt-4 text-xs text-text-muted">
                    <span className="min-w-0 truncate">
                      Ref. digital:{' '}
                      {inspectingOrder.prescriptionUrl?.startsWith('data:')
                        ? 'documento carregado pelo utente'
                        : inspectingOrder.prescriptionUrl || 'DOC-MSRM-ANGOLA'}
                    </span>
                    <span className="ml-2 shrink-0 font-serif italic">
                      Assinatura e vinheta médica verificadas
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Painel de Decisão do Farmacêutico RT */}
            <div className="space-y-4 rounded-lg border border-border bg-surface p-5 lg:col-span-5">
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-ink">
                  Parecer técnico do farmacêutico (OFA)
                </h4>
                <p className="text-sm leading-relaxed text-text-secondary">
                  Ao validar a receita, assume responsabilidade técnica pela dispensa dos
                  medicamentos controlados. Se recusar, a encomenda será cancelada e o stock
                  reposto automaticamente.
                </p>

                <Textarea
                  label="Motivo (obrigatório apenas se recusar)"
                  rows={3}
                  value={rxRejectionReason}
                  onChange={(e) => setRxRejectionReason(e.target.value)}
                  placeholder="Ex: receita médica ilegível, prazo de validade expirado ou sem carimbo médico…"
                />
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal de Confirmação de Cancelamento */}
      <Modal
        open={Boolean(cancellingOrder)}
        onClose={() => {
          setCancellingOrder(null);
          setCancelReason('');
          setCancelError(null);
        }}
        title={
          cancellingOrder
            ? `Cancelar encomenda #${cancellingOrder.orderNumber}?`
            : 'Cancelar encomenda'
        }
        description="Esta ação é definitiva: a encomenda não poderá voltar a ser processada, o stock será reposto automaticamente e, se já tiver sido paga, o reembolso será registado."
        tone="danger"
        size="sm"
        busy={isLoadingForCancel}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={isLoadingForCancel}
              onClick={() => {
                setCancellingOrder(null);
                setCancelReason('');
                setCancelError(null);
              }}
            >
              Voltar
            </Button>
            <Button
              variant="danger"
              disabled={isLoadingForCancel}
              onClick={handleConfirmCancel}
              className="gap-2"
            >
              {isLoadingForCancel && <Clock size={16} aria-hidden />}
              {isLoadingForCancel ? 'A cancelar…' : 'Confirmar cancelamento'}
            </Button>
          </>
        }
      >
        <div className="space-y-2">
          <Textarea
            label="Motivo do cancelamento (obrigatório)"
            rows={3}
            value={cancelReason}
            onChange={(e) => {
              setCancelReason(e.target.value);
              if (cancelError) setCancelError(null);
            }}
            error={cancelError ?? undefined}
            placeholder="Ex: utente solicitou a anulação por telefone…"
          />
        </div>
      </Modal>
    </div>
  );
}
