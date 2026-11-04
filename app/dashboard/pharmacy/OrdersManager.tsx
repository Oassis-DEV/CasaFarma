'use client';

// ==============================================================================
// CasaFarma - Gestão de Pedidos e Encomendas Recebidas da Farmácia
// ==============================================================================

import React, { useState } from 'react';
import { DbOrder, PharmacyOrderStatus } from '@/lib/db';
import { updateOrderStatusAction } from '@/app/actions/pharmacy';
import { useRouter } from 'next/navigation';

interface Props {
  initialOrders: DbOrder[];
  pharmacyId: string;
}

const ORDER_STATUS_CONFIG: Record<
  PharmacyOrderStatus,
  { label: string; bg: string; text: string; border: string; icon: string }
> = {
  PENDING: {
    label: 'Pendente / Aguardando',
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    border: 'border-amber-200',
    icon: '⏳',
  },
  PREPARING: {
    label: 'Em Preparação / Separação',
    bg: 'bg-blue-50',
    text: 'text-blue-800',
    border: 'border-blue-200',
    icon: '📦',
  },
  READY_FOR_DELIVERY: {
    label: 'Pronto para Entrega / Levantamento',
    bg: 'bg-purple-50',
    text: 'text-purple-800',
    border: 'border-purple-200',
    icon: '🛵',
  },
  COMPLETED: {
    label: 'Concluído / Entregue',
    bg: 'bg-emerald-50',
    text: 'text-emerald-800',
    border: 'border-emerald-200',
    icon: '✓',
  },
  CANCELLED: {
    label: 'Cancelado',
    bg: 'bg-red-50',
    text: 'text-red-800',
    border: 'border-red-200',
    icon: '✕',
  },
};

export default function OrdersManager({ initialOrders }: Props) {
  const router = useRouter();
  const [orders, setOrders] = useState<DbOrder[]>(initialOrders);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [loadingOrderId, setLoadingOrderId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Cálculos rápidos
  const totalOrders = orders.length;
  const preparingCount = orders.filter((o) => o.status === 'PREPARING' || o.status === 'PENDING').length;
  const readyCount = orders.filter((o) => o.status === 'READY_FOR_DELIVERY').length;
  const totalRevenue = orders
    .filter((o) => o.status !== 'CANCELLED')
    .reduce((acc, o) => acc + o.totalAmount, 0);

  // Filtro
  const filteredOrders = orders.filter((o) => {
    if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
    return true;
  });

  const handleStatusChange = async (orderId: string, newStatus: PharmacyOrderStatus) => {
    setLoadingOrderId(orderId);
    setFeedback(null);
    try {
      const res = await updateOrderStatusAction(orderId, newStatus);
      if (res.success) {
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status: newStatus, updatedAt: new Date() } : o))
        );
        setFeedback({ text: res.message || 'Status atualizado com sucesso.', type: 'success' });
        router.refresh();
      } else {
        setFeedback({ text: res.message || 'Erro ao atualizar status.', type: 'error' });
      }
    } catch {
      setFeedback({ text: 'Falha na comunicação com o servidor.', type: 'error' });
    } finally {
      setLoadingOrderId(null);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Toast Feedback */}
      {feedback && (
        <div
          className={`p-4 rounded-2xl text-xs font-semibold flex items-center justify-between shadow-sm animate-fadeIn ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
              : 'bg-red-50 text-red-900 border border-red-200'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-slate-700 ml-4 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* KPI Cards de Pedidos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">
            Total de Encomendas
          </span>
          <div className="text-2xl font-black text-slate-900 mt-1">{totalOrders}</div>
          <span className="text-[11px] text-slate-500 mt-0.5 block">Recebidas no marketplace</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-blue-200 shadow-sm bg-gradient-to-br from-white to-blue-50/30">
          <span className="text-xs text-blue-800 font-bold uppercase tracking-wider">
            A Separar / Preparar
          </span>
          <div className="text-2xl font-black text-blue-700 mt-1">{preparingCount}</div>
          <span className="text-[11px] text-blue-800 font-medium mt-0.5 block">
            Aguardando expedição pelo balcão
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-purple-200 shadow-sm bg-gradient-to-br from-white to-purple-50/30">
          <span className="text-xs text-purple-800 font-bold uppercase tracking-wider">
            Prontos para Entrega
          </span>
          <div className="text-2xl font-black text-purple-700 mt-1">{readyCount}</div>
          <span className="text-[11px] text-purple-800 font-medium mt-0.5 block">
            Aguardando estafeta ou utente
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">
            Faturação Concluída
          </span>
          <div className="text-2xl font-black text-emerald-700 mt-1">
            {totalRevenue.toLocaleString('pt-AO', { minimumFractionDigits: 2 })} Kz
          </div>
          <span className="text-[11px] text-emerald-700 font-medium mt-0.5 block">
            Receita líquida processada
          </span>
        </div>
      </div>

      {/* Lista de Encomendas */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-6">
        
        {/* Cabeçalho e Filtro por Status */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-black text-slate-900 tracking-tight">
              Encomendas Recebidas dos Utentes
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Faça a triagem, confira as receitas médicas e atualize o status para cada pedido local.
            </p>
          </div>

          <div className="flex items-center space-x-2 text-xs">
            <span className="font-bold text-slate-600">Filtrar por Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-medium outline-none"
            >
              <option value="ALL">Todas as Encomendas</option>
              <option value="PENDING">Pendentes</option>
              <option value="PREPARING">Em Preparação</option>
              <option value="READY_FOR_DELIVERY">Pronto para Entrega</option>
              <option value="COMPLETED">Concluído</option>
              <option value="CANCELLED">Cancelado</option>
            </select>
          </div>
        </div>

        {/* Lista de Pedidos em Cards Ricos */}
        {filteredOrders.length === 0 ? (
          <div className="py-12 text-center text-slate-500 text-xs">
            Nenhuma encomenda recebida com o filtro selecionado.
          </div>
        ) : (
          <div className="space-y-4">
            {filteredOrders.map((order) => {
              const cfg = ORDER_STATUS_CONFIG[order.status];
              const isLoading = loadingOrderId === order.id;

              return (
                <div
                  key={order.id}
                  className={`rounded-2xl border p-5 transition space-y-4 ${
                    order.requiresPrescription ? 'border-amber-200 bg-amber-50/10' : 'border-slate-200 bg-white'
                  }`}
                >
                  {/* Topo do Pedido: Número, Data, Status */}
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pb-3 border-b border-slate-100">
                    <div className="flex items-center space-x-3">
                      <span className="font-mono font-black text-slate-900 text-sm">
                        {order.orderNumber}
                      </span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${cfg.bg} ${cfg.text} ${cfg.border} inline-flex items-center gap-1`}>
                        <span>{cfg.icon}</span>
                        <span>{cfg.label}</span>
                      </span>

                      {order.requiresPrescription && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
                          <span>🔒</span>
                          <span>Exige Receita Médica</span>
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] text-slate-400">
                      Recebido em: {new Date(order.createdAt).toLocaleString('pt-AO')}
                    </div>
                  </div>

                  {/* Informações do Utente e Entrega */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-700">
                    <div>
                      <span className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                        Utente / Destinatário:
                      </span>
                      <div className="font-bold text-slate-900 text-sm">{order.customerName}</div>
                      <div className="text-slate-600 mt-0.5">
                        📞 Telefone: <strong className="text-slate-900">{order.customerPhone}</strong>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        Pagamento: <strong className="text-slate-800">{order.paymentMethod}</strong>
                      </div>
                    </div>

                    <div>
                      <span className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                        Endereço de Entrega (Angola):
                      </span>
                      <div className="text-slate-900 font-medium">
                        {order.shippingStreet}, {order.shippingDistrict}
                      </div>
                      <div className="text-slate-600">
                        {order.shippingMunicipality} ({order.shippingProvince})
                      </div>
                      <div className="text-[11px] text-emerald-800 font-medium mt-0.5">
                        📍 Referência: {order.shippingReferencePoint}
                      </div>
                    </div>
                  </div>

                  {/* Banner de Receita Médica se aplicável */}
                  {order.requiresPrescription && (
                    <div className="p-3.5 rounded-xl bg-amber-100/60 border border-amber-200 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <div className="flex items-center space-x-2">
                        <span className="text-lg">📋</span>
                        <div>
                          <span className="font-bold text-amber-950 block">
                            Receita Médica Anexada pelo Utente
                          </span>
                          <span className="text-[11px] text-amber-900">
                            Status da Receita: <strong>{order.prescriptionStatus || 'PENDING_VALIDATION'}</strong>. O Farmacêutico RT deve conferir a prescrição antes da entrega.
                          </span>
                        </div>
                      </div>

                      {order.prescriptionUrl && (
                        <a
                          href={order.prescriptionUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="py-1.5 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition shadow-sm shrink-0"
                        >
                          Visualizar Receita Médica ↗
                        </a>
                      )}
                    </div>
                  )}

                  {/* Itens do Pedido */}
                  <div>
                    <span className="text-[11px] font-bold text-slate-500 uppercase block mb-1.5">
                      Itens para Separação no Estoque:
                    </span>
                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 divide-y divide-slate-100 text-xs">
                      {order.items.map((item) => (
                        <div key={item.id} className="py-2 flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <span className="font-bold text-slate-900">{item.productName}</span>
                            <span className="text-slate-500 text-[11px]">({item.dosage} • {item.presentation})</span>
                            {item.requiresPrescription && (
                              <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.2 rounded">
                                MSRM
                              </span>
                            )}
                          </div>

                          <div className="text-right">
                            <span className="font-semibold text-slate-700 mr-3">Qtd: {item.quantity}</span>
                            <span className="font-mono font-bold text-slate-900">
                              {item.subtotal.toLocaleString('pt-AO', { minimumFractionDigits: 2 })} Kz
                            </span>
                          </div>
                        </div>
                      ))}

                      {/* Totais do Pedido */}
                      <div className="pt-2 flex justify-between font-bold text-xs text-slate-900">
                        <span>Total a Receber (com taxa de entrega):</span>
                        <span className="text-sm font-black text-emerald-700">
                          {order.totalAmount.toLocaleString('pt-AO', { minimumFractionDigits: 2 })} Kz
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Seletor de Alteração de Status Local (Requisito 2) */}
                  <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                    <span className="text-xs font-bold text-slate-700">
                      Atualizar Status da Encomenda no Balcão:
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {(['PENDING', 'PREPARING', 'READY_FOR_DELIVERY', 'COMPLETED', 'CANCELLED'] as PharmacyOrderStatus[]).map(
                        (st) => {
                          const isCurrent = order.status === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              disabled={isLoading || isCurrent}
                              onClick={() => handleStatusChange(order.id, st)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition border ${
                                isCurrent
                                  ? 'bg-slate-900 text-white border-slate-900 shadow-sm cursor-default'
                                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100 disabled:opacity-50'
                              }`}
                            >
                              {isLoading && loadingOrderId === order.id ? '...' : ORDER_STATUS_CONFIG[st].label}
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>

                </div>
              );
            })}
          </div>
        )}

      </div>

    </div>
  );
}

