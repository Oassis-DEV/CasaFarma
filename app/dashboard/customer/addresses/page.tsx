// ==============================================================================
// CasaFarma - Livro de endereços do utente (Server Component)
// ==============================================================================

import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { ArrowLeft, MapPin } from 'lucide-react';
import { getCurrentSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import AddressesManager from './AddressesManager';

export const instant = false;

export const metadata = {
  title: 'Livro de endereços | CasaFarma Angola',
  description: 'Gira as suas moradas de entrega guardadas na CasaFarma.',
  robots: { index: false, follow: false },
};

export default async function CustomerAddressesPage() {
  await connection();

  const session = await getCurrentSession();
  if (!session || session.role !== 'CUSTOMER') {
    redirect('/auth/login?redirect=/dashboard/customer/addresses');
  }

  const [addresses, deliveryZones] = await Promise.all([
    db.address.listByUser(session.userId),
    db.deliveryZone.listActive(),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="sticky top-0 z-20 border-b border-border bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link
            href="/dashboard/customer"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-brand hover:underline"
          >
            <ArrowLeft size={16} aria-hidden />
            Voltar ao painel
          </Link>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-text-muted">
            <MapPin size={14} aria-hidden />
            Livro de endereços
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[960px] flex-1 px-4 py-6 pb-24 sm:px-6 sm:pb-8 lg:px-8">
        <AddressesManager initialAddresses={addresses} deliveryZones={deliveryZones} />
      </main>
    </div>
  );
}
