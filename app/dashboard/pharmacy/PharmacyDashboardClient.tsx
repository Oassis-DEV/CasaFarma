'use client';

// ==============================================================================
// CasaFarma - Painel Unificado da Farmácia Aprovada (Client Interface)
// ==============================================================================

import React, { useState } from 'react';
import { DbPharmacyProfile, DbProduct, DbOrder } from '@/lib/db';
import ComplianceAlertBanner from './ComplianceAlertBanner';
import InventoryManager from './InventoryManager';
import OrdersManager from './OrdersManager';

interface Props {
  profile: DbPharmacyProfile;
  initialProducts: DbProduct[];
  initialOrders: DbOrder[];
}

type ActiveTab = 'INVENTORY' | 'ORDERS';

export default function PharmacyDashboardClient({
  profile,
  initialProducts,
  initialOrders,
}: Props) {
  const [activeTab, setActiveTab] = useState<ActiveTab>('INVENTORY');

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
      <div className="flex border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('INVENTORY')}
          className={`py-3.5 px-6 text-sm font-bold border-b-2 transition flex items-center space-x-2 ${
            activeTab === 'INVENTORY'
              ? 'border-emerald-600 text-emerald-800'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
          }`}
        >
          <span>📦</span>
          <span>Gestão de Inventário (Medicamentos)</span>
          <span className="ml-1.5 px-2 py-0.5 rounded-full text-xs font-mono bg-slate-100 text-slate-700">
            {initialProducts.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ORDERS')}
          className={`py-3.5 px-6 text-sm font-bold border-b-2 transition flex items-center space-x-2 ${
            activeTab === 'ORDERS'
              ? 'border-emerald-600 text-emerald-800'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
          }`}
        >
          <span>📋</span>
          <span>Encomendas Recebidas (Pedidos)</span>
          {pendingOrdersCount > 0 && (
            <span className="ml-1.5 px-2 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-500 text-white animate-pulse">
              {pendingOrdersCount}
            </span>
          )}
        </button>
      </div>

      {/* Conteúdo Conforme a Aba Ativa */}
      {activeTab === 'INVENTORY' ? (
        <InventoryManager
          initialProducts={initialProducts}
          pharmacyId={profile.id}
        />
      ) : (
        <OrdersManager
          initialOrders={initialOrders}
          pharmacyId={profile.id}
        />
      )}

    </div>
  );
}

