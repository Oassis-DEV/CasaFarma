// ==============================================================================
// CasaFarma - Página de Meus Pedidos (Server Component)
// Permite ao cliente acompanhar em tempo real o status, logística e pagamentos em Angola
// ==============================================================================

import { getCurrentSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import CustomerOrdersClient from '@/components/orders/CustomerOrdersClient';

// Depende da sessão e da base de dados no topo da árvore.
export const instant = false;

export const metadata = {
  title: 'Meus Pedidos & Rastreamento | CasaFarma Angola',
  description: 'Acompanhe em tempo real o progresso dos seus medicamentos, validação de receitas e entrega em Angola.',
};

export default async function OrdersPage() {
  await connection();
  const session = await getCurrentSession();

  if (!session || session.role !== 'CUSTOMER') {
    redirect('/auth/login?redirect=/orders');
  }

  const orders = await db.order.listByCustomer(session.userId);

  return <CustomerOrdersClient initialOrders={orders} userName={session.fullName} />;
}

