'use client';

// ==============================================================================
// CasaFarma - Acompanhamento de Pedidos em Tempo Real (Customer Orders Portal)
// Suporte a:
// 1. Stepper visual: Pendente -> Confirmado -> Em Rota -> Entregue
// 2. Gateway Angola: Simulação Multicaixa Express, Referência EMIS, Contra-entrega
// 3. Notificações simuladas SMS / WhatsApp
// 4. Cancelamento com reposição de estoque
// ==============================================================================

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Banknote,
  Bell,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Landmark,
  MapPin,
  Package,
  PackageSearch,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Store,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { DbOrder, DbPharmacyProfile, PharmacyOrderStatus } from '@/lib/db';
import {
  cancelCustomerOrderAction,
  getCustomerOrdersAction,
  simulateCustomerPaymentAction,
} from '@/app/actions/customer';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { OrderStatusBadge } from '@/components/ui/OrderStatusBadge';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { cn } from '@/lib/utils/cn';
import { formatKz } from '@/lib/utils/format';

type OrderWithPharmacy = DbOrder & { pharmacy?: DbPharmacyProfile };

interface Props {
  initialOrders: OrderWithPharmacy[];
  userName: string;
}

const FILTERS = [
  { id: 'ALL', label: 'Todas' },
  { id: 'ACTIVE', label: 'Em curso' },
  { id: 'COMPLETED', label: 'Entregues' },
  { id: 'CANCELLED', label: 'Canceladas' },
] as const;

const CANCEL_REASONS = [
  'Desisti da compra ou encomendei por engano',
  'Endereço de entrega incorreto',
  'Prefiro comprar presencialmente na farmácia',
  'Problema no método de pagamento',
];

function formatDateTime(value: Date | string) {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('pt-AO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function CustomerOrdersClient({ initialOrders, userName }: Props) {
  const [orders, setOrders] = useState<OrderWithPharmacy[]>(initialOrders);
  const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED'>('ALL');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(
    initialOrders.length > 0 ? initialOrders[0].id : null
  );

  // Estados de ações
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleRefreshOrders = async () => {
    setIsRefreshing(true);
    try {
      const res = await getCustomerOrdersAction();
      if (res.success) {
        setOrders(res.orders);
        setFeedbackMessage({
          type: 'success',
          text: 'Estado das encomendas atualizado com o servidor.',
        });
      }
    } catch {
      setFeedbackMessage({ type: 'error', text: 'Falha ao atualizar pedidos.' });
    } finally {
      setIsRefreshing(false);
    }
  };

  // Modal de Cancelamento
  const [cancelModalOrder, setCancelModalOrder] = useState<OrderWithPharmacy | null>(null);
  const [cancelReason, setCancelReason] = useState(CANCEL_REASONS[0]);

  // Filtragem
  const filteredOrders = orders.filter((o) => {
    if (filter === 'ACTIVE') {
      return (
        o.status === 'PENDING' || o.status === 'PREPARING' || o.status === 'READY_FOR_DELIVERY'
      );
    }
    if (filter === 'COMPLETED') return o.status === 'COMPLETED';
    if (filter === 'CANCELLED') return o.status === 'CANCELLED';
    return true;
  });

  const selectedOrder = orders.find((o) => o.id === selectedOrderId) || filteredOrders[0] || null;

  // Pagamento simulado só faz sentido para encomendas ainda ativas e não pagas.
  const isSelectedOrderPaid = Boolean(selectedOrder?.paymentDetails?.isPaid);
  const canSimulatePayment =
    selectedOrder !== null &&
    selectedOrder.status !== 'CANCELLED' &&
    selectedOrder.status !== 'COMPLETED' &&
    !isSelectedOrderPaid;

  // Ação de Simular Pagamento Multicaixa Express / Referência
  const handleSimulatePayment = async (orderId: string) => {
    setActionLoading(`pay-${orderId}`);
    setFeedbackMessage(null);
    try {
      const res = await simulateCustomerPaymentAction(orderId);
      if (res.success) {
        setOrders((prev) =>
          prev.map((ord) => {
            if (ord.id === orderId) {
              return {
                ...ord,
                paymentDetails: ord.paymentDetails
                  ? {
                      ...ord.paymentDetails,
                      isPaid: true,
                      paidAt: new Date(),
                      mcxPushStatus: 'APPROVED',
                    }
                  : undefined,
              };
            }
            return ord;
          })
        );
        setFeedbackMessage({ type: 'success', text: res.message });
      } else {
        setFeedbackMessage({ type: 'error', text: res.message });
      }
    } catch {
      setFeedbackMessage({ type: 'error', text: 'Erro ao simular o pagamento.' });
    } finally {
      setActionLoading(null);
    }
  };

  // Ação de Confirmar Cancelamento
  const handleConfirmCancel = async () => {
    if (!cancelModalOrder) return;
    const orderId = cancelModalOrder.id;
    setActionLoading(`cancel-${orderId}`);
    setFeedbackMessage(null);

    try {
      const res = await cancelCustomerOrderAction(orderId, cancelReason);
      if (res.success) {
        setOrders((prev) =>
          prev.map((ord) => {
            if (ord.id === orderId) {
              return {
                ...ord,
                status: 'CANCELLED' as PharmacyOrderStatus,
                cancellationReason: cancelReason,
                cancelledAt: new Date(),
              };
            }
            return ord;
          })
        );
        setFeedbackMessage({ type: 'success', text: res.message });
        setCancelModalOrder(null);
      } else {
        setFeedbackMessage({ type: 'error', text: res.message });
      }
    } catch {
      setFeedbackMessage({ type: 'error', text: 'Erro ao cancelar a encomenda.' });
    } finally {
      setActionLoading(null);
    }
  };

  // Stepper de progresso
  const renderProgressStepper = (status: PharmacyOrderStatus, deliveryType: string) => {
    const isCancelled = status === 'CANCELLED';

    const steps = [
      {
        key: 'PENDING',
        title: 'Pendente',
        sub: 'Recebido na plataforma',
        Icon: Clock,
      },
      {
        key: 'PREPARING',
        title: 'Confirmado pela farmácia',
        sub: 'Receita e itens conferidos',
        Icon: Package,
      },
      {
        key: 'READY_FOR_DELIVERY',
        title: deliveryType === 'STORE_PICKUP' ? 'Pronto no balcão' : 'Em rota de entrega',
        sub:
          deliveryType === 'STORE_PICKUP'
            ? 'Disponível para levantamento'
            : 'Estafeta em trânsito',
        Icon: deliveryType === 'STORE_PICKUP' ? Store : Truck,
      },
      {
        key: 'COMPLETED',
        title: 'Entregue',
        sub: 'Concluído com sucesso',
        Icon: CheckCircle2,
      },
    ];

    const getStepStatus = (stepIndex: number) => {
      if (isCancelled) return 'cancelled';
      const orderStatuses: PharmacyOrderStatus[] = [
        'PENDING',
        'PREPARING',
        'READY_FOR_DELIVERY',
        'COMPLETED',
      ];
      const currentIdx = orderStatuses.indexOf(status);
      if (currentIdx > stepIndex) return 'finished';
      if (currentIdx === stepIndex) return 'current';
      return 'upcoming';
    };

    if (isCancelled) {
      return (
        <Alert tone="danger" icon={<XCircle size={20} aria-hidden />} title="Encomenda cancelada">
          Esta encomenda foi anulada. O stock de medicamentos foi devolvido ao catálogo da
          farmácia.
        </Alert>
      );
    }

    return (
      <ol className="grid grid-cols-2 gap-2 py-1 sm:grid-cols-4 sm:gap-4">
        {steps.map((step, idx) => {
          const stepStatus = getStepStatus(idx);
          const isCurrent = stepStatus === 'current';
          const isFinished = stepStatus === 'finished';
          const Icon = step.Icon;

          return (
            <li
              key={step.key}
              className={cn(
                'flex flex-col items-center justify-start gap-1.5 rounded-lg border p-3 text-center',
                isCurrent
                  ? 'border-brand bg-brand-tint'
                  : isFinished
                    ? 'border-brand/30 bg-surface-raised'
                    : 'border-border bg-surface-alt text-text-muted'
              )}
            >
              <span
                className={cn(
                  'flex h-8 w-8 items-center justify-center rounded-sm',
                  isCurrent
                    ? 'bg-brand text-surface'
                    : isFinished
                      ? 'bg-brand-tint text-brand'
                      : 'bg-surface-alt text-text-muted'
                )}
              >
                {isFinished ? <Check size={16} aria-hidden /> : <Icon size={16} aria-hidden />}
              </span>
              <span
                className={cn(
                  'block text-xs font-bold leading-tight',
                  isCurrent ? 'text-brand-active' : 'text-ink'
                )}
              >
                {step.title}
              </span>
              <span className="block text-xs leading-tight text-text-muted">{step.sub}</span>
            </li>
          );
        })}
      </ol>
    );
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <Card className="flex flex-col gap-4 border-brand/30 bg-brand-tint p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-brand">
            <ShieldCheck size={14} aria-hidden />
            Portal do utente · Angola
          </span>
          <h1 className="text-xl font-bold tracking-tight text-brand-active sm:text-2xl">
            Meus pedidos e acompanhamento
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-brand">
            Olá, <strong className="text-brand-active">{userName}</strong>. Acompanhe em tempo
            real a validação técnica das suas receitas e o despacho logístico.
          </p>
        </div>

        <Link
          href="/marketplace"
          className={buttonClasses({ variant: 'secondary', className: 'shrink-0 gap-2' })}
        >
          <ShoppingBag size={16} aria-hidden />
          Explorar catálogo
        </Link>
      </Card>

      {/* Feedback */}
      {feedbackMessage && (
        <Alert
          tone={feedbackMessage.type === 'success' ? 'success' : 'danger'}
          icon={
            feedbackMessage.type === 'success' ? (
              <CheckCircle2 size={18} aria-hidden />
            ) : (
              <AlertTriangle size={18} aria-hidden />
            )
          }
          className="items-start"
        >
          <div className="flex items-start justify-between gap-3">
            <span>{feedbackMessage.text}</span>
            <button
              type="button"
              onClick={() => setFeedbackMessage(null)}
              aria-label="Fechar mensagem"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-current hover:bg-surface-raised/60"
            >
              <X size={16} aria-hidden />
            </button>
          </div>
        </Alert>
      )}

      {/* Filtros */}
      <Card className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar encomendas">
          {FILTERS.map((f) => {
            const count =
              f.id === 'ALL'
                ? orders.length
                : f.id === 'ACTIVE'
                  ? orders.filter(
                      (o) => o.status !== 'COMPLETED' && o.status !== 'CANCELLED'
                    ).length
                  : orders.filter((o) => o.status === f.id).length;

            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={cn(
                  'inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors',
                  filter === f.id
                    ? 'bg-brand text-surface'
                    : 'text-text-secondary hover:bg-surface-alt hover:text-ink'
                )}
              >
                {f.label}
                <span
                  className={cn(
                    'rounded-sm px-1.5 text-xs font-bold tabular-nums',
                    filter === f.id ? 'bg-surface/20' : 'bg-surface-alt text-text-muted'
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-text-muted">
            A exibir <strong className="text-ink">{filteredOrders.length}</strong> encomenda(s)
          </span>
          <Button
            variant="secondary"
            onClick={handleRefreshOrders}
            disabled={isRefreshing}
            className="gap-1.5 px-3 text-sm"
          >
            {isRefreshing ? (
              <Spinner size={16} label="A atualizar encomendas" />
            ) : (
              <RefreshCw size={16} aria-hidden />
            )}
            {isRefreshing ? 'A atualizar…' : 'Atualizar estado'}
          </Button>
        </div>
      </Card>

      {/* Conteúdo */}
      {filteredOrders.length === 0 ? (
        <Card>
          <EmptyState
            icon={<PackageSearch size={40} aria-hidden />}
            title="Nenhuma encomenda encontrada"
            description="Ainda não realizou encomendas com este filtro. Explore as farmácias licenciadas pelo MINSA em Angola e faça o seu pedido."
            action={
              <Link href="/marketplace" className={buttonClasses({ className: 'gap-2' })}>
                <ShoppingBag size={16} aria-hidden />
                Ver medicamentos disponíveis
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Lista */}
          <div className="space-y-3 lg:col-span-5">
            {filteredOrders.map((order) => {
              const isSelected = selectedOrder?.id === order.id;
              const isPaid = order.paymentDetails?.isPaid;

              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => setSelectedOrderId(order.id)}
                  aria-pressed={isSelected}
                  className={cn(
                    'w-full space-y-2.5 rounded-lg border-2 p-4 text-left transition-colors',
                    isSelected
                      ? 'border-brand bg-surface-raised'
                      : 'border-border bg-surface-raised hover:border-border-strong'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="block font-mono text-sm font-bold text-ink">
                        #{order.orderNumber}
                      </span>
                      <span className="block text-xs text-text-muted">
                        {formatDateTime(order.createdAt)}
                      </span>
                    </div>

                    <OrderStatusBadge status={order.status} />
                  </div>

                  <div className="flex items-center justify-between border-t border-border pt-2 text-sm text-text-secondary">
                    <span className="truncate pr-2 font-medium">
                      {order.pharmacy?.tradeName || 'Farmácia parceira'}
                    </span>
                    <span className="shrink-0 font-bold tabular-nums text-ink">
                      {formatKz(order.totalAmount)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      tone={isPaid ? 'success' : 'neutral'}
                      size="sm"
                      icon={isPaid ? <Check size={12} aria-hidden /> : undefined}
                    >
                      {isPaid ? 'Pago' : 'Aguardando pagamento'}
                    </Badge>

                    {order.requiresPrescription && (
                      <Badge tone="warning" size="sm" icon={<FileText size={12} aria-hidden />}>
                        Receita médica
                      </Badge>
                    )}

                    <span className="ml-auto inline-flex items-center gap-1 text-xs text-text-muted">
                      {order.deliveryType === 'STORE_PICKUP' ? (
                        <Store size={12} aria-hidden />
                      ) : (
                        <Truck size={12} aria-hidden />
                      )}
                      {order.deliveryType === 'STORE_PICKUP' ? 'Levantamento' : 'Domicílio'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Detalhe */}
          {selectedOrder && (
            <Card className="space-y-6 p-5 sm:p-7 lg:col-span-7">
              <div className="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-center">
                <div>
                  <span className="block text-xs font-bold uppercase tracking-wider text-brand">
                    Detalhes da encomenda
                  </span>
                  <h2 className="font-mono text-lg font-bold text-ink">
                    #{selectedOrder.orderNumber}
                  </h2>
                  <span className="text-sm text-text-muted">
                    Farmácia:{' '}
                    <strong className="text-ink">
                      {selectedOrder.pharmacy?.tradeName || 'Farmácia autorizada'}
                    </strong>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                  <Link
                    href={`/orders/${selectedOrder.id}/invoice`}
                    className={buttonClasses({
                      variant: 'secondary',
                      className: 'gap-1.5',
                    })}
                  >
                    <FileText size={16} aria-hidden />
                    Fatura / Recibo
                  </Link>

                  {(selectedOrder.status === 'PENDING' ||
                    selectedOrder.status === 'PREPARING') && (
                    <Button
                      variant="secondary"
                      onClick={() => setCancelModalOrder(selectedOrder)}
                      className="gap-1.5 border-danger/40 text-danger hover:bg-danger-tint"
                    >
                      <XCircle size={16} aria-hidden />
                      Anular pedido
                    </Button>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-bold uppercase tracking-wider text-ink">
                  Acompanhamento de estado
                </span>
                {renderProgressStepper(selectedOrder.status, selectedOrder.deliveryType)}
              </div>

              {/* Receita */}
              {selectedOrder.requiresPrescription && (
                <div
                  className={cn(
                    'space-y-1 rounded-md border p-3.5 text-sm',
                    selectedOrder.prescriptionStatus === 'APPROVED'
                      ? 'border-brand/30 bg-brand-tint text-brand-active'
                      : selectedOrder.prescriptionStatus === 'REJECTED'
                        ? 'border-danger/30 bg-danger-tint text-danger'
                        : 'border-warning/30 bg-warning-tint text-warning'
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                    <span className="flex items-center gap-1.5">
                      <FileText size={16} aria-hidden />
                      {selectedOrder.prescriptionStatus === 'APPROVED'
                        ? 'Receita validada pelo farmacêutico RT'
                        : selectedOrder.prescriptionStatus === 'REJECTED'
                          ? 'Receita recusada pela farmácia'
                          : 'Receita em análise (ARMED/OFA)'}
                    </span>
                    <span className="rounded-sm border border-current/20 bg-surface-raised/70 px-2 py-0.5 font-mono text-xs uppercase">
                      {selectedOrder.prescriptionStatus || 'PENDING_VALIDATION'}
                    </span>
                  </div>
                  {selectedOrder.prescriptionValidatedBy && (
                    <p className="text-xs opacity-80">
                      Validado por: {selectedOrder.prescriptionValidatedBy}
                    </p>
                  )}
                  {selectedOrder.prescriptionRejectionReason && (
                    <p className="text-xs font-semibold">
                      Motivo: {selectedOrder.prescriptionRejectionReason}
                    </p>
                  )}
                </div>
              )}

              {/* Histórico */}
              {selectedOrder.trackingHistory && selectedOrder.trackingHistory.length > 0 && (
                <div className="space-y-2 rounded-lg border border-border bg-surface-alt p-4">
                  <span className="block text-xs font-bold uppercase tracking-wider text-text-muted">
                    Registo de eventos da encomenda
                  </span>
                  <ul className="space-y-2">
                    {selectedOrder.trackingHistory.map((step, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-sm">
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-sm bg-brand" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-ink">{step.label}</span>
                            <span className="shrink-0 font-mono text-xs text-text-muted">
                              {formatDateTime(step.timestamp)}
                            </span>
                          </div>
                          <p className="text-xs text-text-secondary">{step.description}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Pagamento */}
              <div className="space-y-3 rounded-lg border-2 border-border bg-surface-alt p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ink">
                    <CreditCard size={16} className="text-brand" aria-hidden />
                    Pagamento em Angola
                  </h3>
                  <Badge
                    tone={
                      selectedOrder.paymentDetails?.refundedAt
                        ? 'neutral'
                        : selectedOrder.paymentDetails?.isPaid
                          ? 'success'
                          : 'warning'
                    }
                    size="sm"
                  >
                    {selectedOrder.paymentDetails?.refundedAt
                      ? 'Reembolsado'
                      : selectedOrder.paymentDetails?.isPaid
                        ? 'Liquidado'
                        : 'Aguardando pagamento'}
                  </Badge>
                </div>

                {selectedOrder.paymentDetails?.refundedAt && (
                  <p className="rounded-md border border-border bg-surface-raised p-3 text-xs font-medium text-text-secondary">
                    Reembolso registado
                    {selectedOrder.paymentDetails.refundedAt
                      ? ` em ${new Date(selectedOrder.paymentDetails.refundedAt).toLocaleString('pt-AO')}`
                      : ''}
                    {selectedOrder.paymentDetails.refundNote
                      ? ` — ${selectedOrder.paymentDetails.refundNote}`
                      : ''}
                  </p>
                )}

                {selectedOrder.paymentMethod === 'MULTICAIXA_EXPRESS' && (
                  <div className="space-y-2 rounded-md border border-border bg-surface-raised p-3.5 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-text-muted">
                        <Smartphone size={16} aria-hidden />
                        Telemóvel MCX Express
                      </span>
                      <strong className="font-mono text-ink">
                        {selectedOrder.paymentDetails?.mcxPhone || selectedOrder.customerPhone}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-text-muted">Montante a debitar</span>
                      <strong className="tabular-nums text-ink">
                        {formatKz(selectedOrder.totalAmount)}
                      </strong>
                    </div>
                    {canSimulatePayment ? (
                      <div className="flex flex-col justify-between gap-2 border-t border-border pt-2 sm:flex-row sm:items-center">
                        <span className="text-xs font-medium text-warning">
                          Confirme o pagamento no telemóvel com o PIN da app Multicaixa Express.
                        </span>
                        <Button
                          onClick={() => handleSimulatePayment(selectedOrder.id)}
                          disabled={actionLoading === `pay-${selectedOrder.id}`}
                          className="shrink-0 gap-1.5 px-3 text-sm"
                        >
                          {actionLoading === `pay-${selectedOrder.id}` && <Spinner size={14} />}
                          Simular aprovação MCX
                        </Button>
                      </div>
                    ) : isSelectedOrderPaid ? (
                      <p className="flex items-center gap-1.5 border-t border-border pt-2 text-sm font-bold text-success">
                        <CheckCircle2 size={16} aria-hidden />
                        Pagamento confirmado via Multicaixa Express
                        {selectedOrder.paymentDetails?.paidAt
                          ? ` em ${new Date(selectedOrder.paymentDetails.paidAt).toLocaleTimeString('pt-AO')}`
                          : ''}
                      </p>
                    ) : (
                      <p className="border-t border-border pt-2 text-xs font-medium text-text-muted">
                        Esta encomenda já não está ativa; não há pagamento a confirmar.
                      </p>
                    )}
                  </div>
                )}

                {selectedOrder.paymentMethod === 'MULTICAIXA_REFERENCE' && (
                  <div className="space-y-2 rounded-md border-2 border-brand bg-surface-raised p-4 text-sm">
                    <span className="flex items-center gap-1.5 text-xs font-bold uppercase text-brand">
                      <Landmark size={14} aria-hidden />
                      Referência oficial de pagamento EMIS
                    </span>
                    <div className="grid grid-cols-3 gap-2 rounded-md border border-brand/30 bg-brand-tint/50 p-2 text-center">
                      <div>
                        <span className="block text-xs font-bold uppercase text-text-muted">
                          Entidade
                        </span>
                        <span className="font-mono text-sm font-bold text-ink">
                          {selectedOrder.paymentDetails?.entity || '00123'}
                        </span>
                      </div>
                      <div>
                        <span className="block text-xs font-bold uppercase text-text-muted">
                          Referência
                        </span>
                        <span className="font-mono text-sm font-bold text-brand">
                          {selectedOrder.paymentDetails?.reference || '842 190 321'}
                        </span>
                      </div>
                      <div>
                        <span className="block text-xs font-bold uppercase text-text-muted">
                          Montante
                        </span>
                        <span className="font-mono text-sm font-bold text-ink">
                          {formatKz(selectedOrder.totalAmount)}
                        </span>
                      </div>
                    </div>

                    {canSimulatePayment ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-xs text-text-muted">
                          Válido até 24 horas após a emissão.
                        </span>
                        <Button
                          variant="secondary"
                          onClick={() => handleSimulatePayment(selectedOrder.id)}
                          disabled={actionLoading === `pay-${selectedOrder.id}`}
                          className="gap-1.5 px-3 text-sm"
                        >
                          {actionLoading === `pay-${selectedOrder.id}` && <Spinner size={14} />}
                          Simular pagamento no ATM
                        </Button>
                      </div>
                    ) : isSelectedOrderPaid ? (
                      <span className="flex items-center gap-1.5 pt-1 text-sm font-bold text-success">
                        <CheckCircle2 size={16} aria-hidden />
                        Referência liquidada no sistema bancário EMIS.
                      </span>
                    ) : (
                      <span className="block pt-1 text-xs font-medium text-text-muted">
                        Esta encomenda já não está ativa; não há pagamento a confirmar.
                      </span>
                    )}
                  </div>
                )}

                {selectedOrder.paymentMethod === 'CASH_ON_DELIVERY' && (
                  <div className="space-y-1.5 rounded-md border border-border bg-surface-raised p-3.5 text-sm text-text-secondary">
                    <span className="flex items-center gap-1.5 font-bold text-ink">
                      <Banknote size={16} aria-hidden />
                      Pagamento em dinheiro na entrega
                    </span>
                    <p className="leading-relaxed">
                      {selectedOrder.paymentDetails?.deliveryPaymentNote ||
                        'Tenha o valor em notas angolanas pronto para entrega ao estafeta no ato de receção dos medicamentos.'}
                    </p>
                    {selectedOrder.paymentDetails?.needsChangeFor && (
                      <div className="rounded-sm border border-warning/30 bg-warning-tint p-2 text-warning">
                        Nota informada:{' '}
                        <strong>{formatKz(selectedOrder.paymentDetails.needsChangeFor)}</strong>.
                        O estafeta levará o troco calculado de{' '}
                        <strong>
                          {formatKz(selectedOrder.paymentDetails.changeAmount ?? 0)}
                        </strong>
                        .
                      </div>
                    )}
                  </div>
                )}

                {selectedOrder.paymentMethod === 'POS_ON_DELIVERY' && (
                  <div className="space-y-1 rounded-md border border-border bg-surface-raised p-3.5 text-sm text-text-secondary">
                    <span className="flex items-center gap-1.5 font-bold text-ink">
                      <CreditCard size={16} aria-hidden />
                      Pagamento por cartão no TPA móvel
                    </span>
                    <p>
                      O estafeta trará um terminal de pagamento automático (TPA). Aceita cartões
                      da rede Multicaixa de qualquer banco comercial de Angola.
                    </p>
                  </div>
                )}
              </div>

              {/* Itens */}
              <div className="space-y-3">
                <span className="block text-xs font-bold uppercase tracking-wider text-ink">
                  Medicamentos da encomenda ({selectedOrder.items.length})
                </span>

                <div className="divide-y divide-border overflow-hidden rounded-lg border border-border">
                  {selectedOrder.items.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-3 p-3.5 text-sm">
                      <div className="min-w-0">
                        <span className="block font-bold text-ink">{item.productName}</span>
                        <span className="text-xs text-text-muted">
                          {item.dosage} · {item.presentation} · Qtd:{' '}
                          <strong className="text-ink">{item.quantity}</strong>
                        </span>
                        {item.requiresPrescription && (
                          <Badge
                            tone="warning"
                            size="sm"
                            icon={<FileText size={11} aria-hidden />}
                            className="mt-1"
                          >
                            Receita médica
                          </Badge>
                        )}
                      </div>
                      <span className="shrink-0 font-bold tabular-nums text-ink">
                        {formatKz(item.subtotal)}
                      </span>
                    </div>
                  ))}

                  <dl className="space-y-1.5 bg-surface-alt p-3.5 text-sm">
                    <div className="flex items-center justify-between text-text-secondary">
                      <dt>Subtotal dos medicamentos</dt>
                      <dd className="font-bold tabular-nums text-ink">{formatKz(selectedOrder.subtotal)}</dd>
                    </div>
                    <div className="flex items-center justify-between text-text-secondary">
                      <dt>Taxa de entrega ({selectedOrder.shippingMunicipality})</dt>
                      <dd className="font-bold tabular-nums text-ink">
                        {selectedOrder.deliveryFee === 0
                          ? 'Grátis'
                          : formatKz(selectedOrder.deliveryFee)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between border-t border-border pt-1.5 text-base font-bold">
                      <dt className="text-ink">Total</dt>
                      <dd className="tabular-nums text-brand">{formatKz(selectedOrder.totalAmount)}</dd>
                    </div>
                  </dl>
                </div>
              </div>

              {/* Morada */}
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-surface-alt p-4 text-sm sm:grid-cols-2">
                <div>
                  <span className="flex items-center gap-1 text-xs font-bold uppercase text-text-muted">
                    <Truck size={12} aria-hidden />
                    Modo de entrega
                  </span>
                  <span className="font-bold text-ink">
                    {selectedOrder.deliveryType === 'STORE_PICKUP'
                      ? 'Levantamento no balcão'
                      : 'Entrega ao domicílio'}
                  </span>
                </div>
                <div>
                  <span className="flex items-center gap-1 text-xs font-bold uppercase text-text-muted">
                    <MapPin size={12} aria-hidden />
                    Localização
                  </span>
                  <span className="font-bold text-ink">
                    {selectedOrder.shippingMunicipality}, {selectedOrder.shippingProvince}
                  </span>
                </div>
                <div className="sm:col-span-2">
                  <span className="block text-xs font-bold uppercase text-text-muted">
                    Morada de entrega
                  </span>
                  <span className="font-medium text-ink">{selectedOrder.shippingStreet}</span>
                  {selectedOrder.shippingReferencePoint && (
                    <span className="mt-0.5 block text-xs text-text-muted">
                      Ponto de referência: {selectedOrder.shippingReferencePoint}
                    </span>
                  )}
                </div>
              </div>

              {/* Notificações */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ink">
                    <Bell size={14} aria-hidden />
                    Notificações disparadas (SMS e WhatsApp)
                  </span>
                  <span className="text-xs text-text-muted">Gateways Unitel/Africell simulados</span>
                </div>

                <div className="space-y-2">
                  {selectedOrder.notificationsLog && selectedOrder.notificationsLog.length > 0 ? (
                    selectedOrder.notificationsLog.map((notif) => (
                      <div
                        key={notif.id}
                        className={cn(
                          'space-y-1 rounded-md border p-3 text-sm',
                          notif.channel === 'WHATSAPP'
                            ? 'border-brand/30 bg-brand-tint/70 text-brand-active'
                            : 'border-info/30 bg-info/10 text-ink'
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                          <span className="flex items-center gap-1.5">
                            {notif.channel === 'WHATSAPP' ? (
                              <Smartphone size={13} aria-hidden />
                            ) : (
                              <Bell size={13} aria-hidden />
                            )}
                            {notif.channel === 'WHATSAPP'
                              ? 'WhatsApp Business API'
                              : 'SMS Gateway Angola'}
                          </span>
                          <span className="font-mono text-text-muted">
                            {new Date(notif.sentAt).toLocaleTimeString('pt-AO', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="whitespace-pre-line font-mono text-xs leading-relaxed">
                          {notif.message}
                        </p>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-md border border-border bg-surface-alt p-3 text-center text-sm text-text-muted">
                      Nenhuma notificação registada até ao momento.
                    </div>
                  )}
                </div>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Modal de cancelamento */}
      <Modal
        open={Boolean(cancelModalOrder)}
        onClose={() => setCancelModalOrder(null)}
        title={
          cancelModalOrder
            ? `Anular encomenda #${cancelModalOrder.orderNumber}?`
            : 'Anular encomenda'
        }
        description="O stock dos medicamentos será reposto automaticamente no catálogo da farmácia."
        tone="danger"
        size="sm"
        busy={Boolean(actionLoading?.startsWith('cancel-'))}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setCancelModalOrder(null)}
              disabled={Boolean(actionLoading?.startsWith('cancel-'))}
            >
              Voltar
            </Button>
            <Button
              variant="danger"
              onClick={handleConfirmCancel}
              disabled={Boolean(actionLoading?.startsWith('cancel-'))}
              className="gap-2"
            >
              {actionLoading?.startsWith('cancel-') && <Spinner size={16} />}
              {actionLoading?.startsWith('cancel-') ? 'A anular…' : 'Confirmar anulação'}
            </Button>
          </>
        }
      >
        <Select
          label="Motivo da anulação"
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
        >
          {CANCEL_REASONS.map((reason) => (
            <option key={reason} value={reason}>
              {reason}
            </option>
          ))}
        </Select>
      </Modal>
    </div>
  );
}
