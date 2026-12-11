// ==============================================================================
// CasaFarma - Página do Carrinho e Checkout (Server Component)
// Carrega zonas de entrega da BD, livro de endereços e preferências do utente.
// ==============================================================================

import React, { Suspense } from 'react';
import { connection } from 'next/server';
import { getCurrentSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import CartCheckoutClient from './CartCheckoutClient';

export const instant = false;

export const metadata = {
  title: 'Carrinho & Checkout | CasaFarma Angola',
  description: 'Finalize a sua encomenda com pagamento Multicaixa e entrega em Angola.',
};

async function CartLoader() {
  await connection();

  const [session, deliveryZones] = await Promise.all([
    getCurrentSession(),
    db.deliveryZone.listActive(),
  ]);

  const isAuthenticatedCustomer = Boolean(session && session.role === 'CUSTOMER');
  let savedAddresses: Awaited<ReturnType<typeof db.address.listByUser>> = [];
  let customerPhone = '';
  let notifySms = true;
  let notifyWhatsapp = true;

  if (session && session.role === 'CUSTOMER') {
    const [user, addresses] = await Promise.all([
      db.user.findById(session.userId),
      db.address.listByUser(session.userId),
    ]);
    savedAddresses = addresses;
    if (user) {
      customerPhone = user.phone;
      notifySms = user.notifySms;
      notifyWhatsapp = user.notifyWhatsapp;
    }
  }

  return (
    <CartCheckoutClient
      deliveryZones={deliveryZones}
      savedAddresses={savedAddresses}
      customerPhone={customerPhone}
      notifySms={notifySms}
      notifyWhatsapp={notifyWhatsapp}
      isAuthenticatedCustomer={isAuthenticatedCustomer}
    />
  );
}

export default function CartPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl space-y-6" aria-hidden>
          <div className="h-16 rounded-lg bg-surface-alt" />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="h-96 rounded-lg bg-surface-alt lg:col-span-2" />
            <div className="h-72 rounded-lg bg-surface-alt" />
          </div>
        </div>
      }
    >
      <CartLoader />
    </Suspense>
  );
}
