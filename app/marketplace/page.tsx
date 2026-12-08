// ==============================================================================
// CasaFarma - Página Principal do Marketplace (Server Component)
// Carrega todos os produtos de farmácias aprovadas e renderiza o catálogo
// ==============================================================================

import { Suspense } from 'react';
import { connection } from 'next/server';
import { db } from '@/lib/db';
import MarketplaceClient from '@/components/marketplace/MarketplaceClient';

export const metadata = {
  title: 'Catálogo de Medicamentos | CasaFarma Angola',
  description: 'Pesquise medicamentos por nome comercial ou princípio ativo em farmácias licenciadas pelo MINSA em Angola.',
};

// O catálogo é lido da base de dados em memória a cada pedido; dentro de
// <Suspense> esta leitura fica de fora do shell estático (Cache Components).
async function MarketplaceCatalog() {
  // `connection()` opta por renderização por pedido: a base de dados em
  // memória muda durante o runtime e não pode ser congelada no build.
  await connection();
  const products = await db.product.listActiveWithPharmacy();

  return <MarketplaceClient initialProducts={products} />;
}

function MarketplaceCatalogFallback() {
  return (
    <div className="space-y-6" aria-hidden>
      <div className="h-52 rounded-lg bg-surface-alt sm:h-44" />
      <div className="h-16 rounded-lg bg-surface-alt" />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <div className="hidden h-[420px] rounded-lg bg-surface-alt lg:block" />
        <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:gap-4 xl:grid-cols-3">
          {Array.from({ length: 9 }).map((_, index) => (
            <div key={index} className="h-80 rounded-lg bg-surface-alt" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function MarketplacePage() {
  return (
    <Suspense fallback={<MarketplaceCatalogFallback />}>
      <MarketplaceCatalog />
    </Suspense>
  );
}
