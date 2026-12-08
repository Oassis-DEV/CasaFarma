'use client';

// ==============================================================================
// CasaFarma - Painel Unificado da Farmácia Aprovada (Client Interface)
// ==============================================================================

import React, { useState } from 'react';
import { ClipboardList, Package } from 'lucide-react';
import { DbPharmacyProfile, DbProduct, DbOrder } from '@/lib/db';
import { cn } from '@/lib/utils/cn';
import ComplianceAlertBanner from './ComplianceAlertBanner';
import InventoryManager from './InventoryManager';
import OrdersManager, { OrdersFeedback, StatusFilter } from './OrdersManager';

interface Props {
  profile: DbPharmacyProfile;
  initialProducts: DbProduct[];
  initialOrders: DbOrder[];
}

type ActiveTab = 'INVENTORY' | 'ORDERS';

const TABS = [
  { id: 'INVENTORY' as const, label: 'Gestão de inventário', Icon: Package },
  { id: 'ORDERS' as const, label: 'Encomendas recebidas', Icon: ClipboardList },
];

export default function PharmacyDashboardClient({
  profile,
  initialProducts,
  initialOrders,
}: Props) {
  const [activeTab, setActiveTab] = useState<ActiveTab>('INVENTORY');

  // Elevado ao pai: o `key` do OrdersManager provoca remount a cada
  // router.refresh(), o que apagaria o toast e o filtro se ficassem lá dentro.
  const [ordersFeedback, setOrdersFeedback] = useState<OrdersFeedback | null>(null);
  const [ordersStatusFilter, setOrdersStatusFilter] = useState<StatusFilter>('ALL');

  const pendingOrdersCount = initialOrders.filter(
    (o) => o.status === 'PENDING' || o.status === 'PREPARING'
  ).length;

  return (
    <div className="space-y-6">
      {/* 3. ALERTA FIXO DE CONFORMIDADE REGULATÓRIA */}
      <ComplianceAlertBanner
        rtName={profile.responsavelTecnico}
        ofaNumber={profile.carteiraProfissional}
      />

      {/* Navegação entre Abas Principais */}
      <div
        role="tablist"
        aria-label="Secções do painel da farmácia"
        className="flex overflow-x-auto border-b border-border"
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          const Icon = tab.Icon;
          const count = tab.id === 'INVENTORY' ? initialProducts.length : pendingOrdersCount;

          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors sm:px-5',
                active
                  ? 'border-brand text-brand'
                  : 'border-transparent text-text-muted hover:border-border-strong hover:text-ink'
              )}
            >
              <Icon size={16} aria-hidden />
              <span>{tab.label}</span>
              {(tab.id === 'INVENTORY' || count > 0) && (
                <span
                  className={cn(
                    'rounded-sm px-1.5 py-0.5 font-mono text-xs font-bold',
                    tab.id === 'ORDERS' && count > 0
                      ? 'bg-warning-tint text-warning'
                      : 'bg-surface-alt text-text-secondary'
                  )}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Conteúdo Conforme a Aba Ativa */}
      {activeTab === 'INVENTORY' ? (
        <InventoryManager
          key={initialProducts.map((p) => `${p.id}:${p.stock}:${p.price}:${p.name}`).join('|')}
          initialProducts={initialProducts}
          pharmacyId={profile.id}
        />
      ) : (
        <OrdersManager
          key={initialOrders.map((o) => `${o.id}:${o.status}:${o.prescriptionStatus}`).join('|')}
          initialOrders={initialOrders}
          pharmacyId={profile.id}
          feedback={ordersFeedback}
          onFeedbackChange={setOrdersFeedback}
          statusFilter={ordersStatusFilter}
          onStatusFilterChange={setOrdersStatusFilter}
        />
      )}
    </div>
  );
}
