// ==============================================================================
// CasaFarma - Página de Detalhes do Produto (Server Component)
// Exibe informações completas, farmácia vendedora com selo MINSA,
// alerta de receita médica e adição ao carrinho
// ==============================================================================

import { db } from '@/lib/db';
import { notFound } from 'next/navigation';
import ProductDetailClient from './ProductDetailClient';

// Depende de `params` e da base de dados a cada pedido.
export const instant = false;

interface Props {
  params: Promise<{ productId: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { productId } = await params;
  const product = await db.product.findByIdWithPharmacy(productId);
  if (!product) {
    return { title: 'Produto não encontrado | CasaFarma' };
  }
  return {
    title: `${product.name} - ${product.dosage} | CasaFarma Angola`,
    description: `${product.activeIngredient} • ${product.presentation} • ${product.pharmacy.tradeName}`,
  };
}

export default async function ProductDetailPage({ params }: Props) {
  const { productId } = await params;
  const product = await db.product.findByIdWithPharmacy(productId);

  if (!product) {
    notFound();
  }

  // Buscar produtos relacionados da mesma farmácia (excluindo este)
  const pharmacyProducts = await db.product.listActiveWithPharmacy();
  const relatedProducts = pharmacyProducts
    .filter((p) => p.pharmacyId === product.pharmacyId && p.id !== product.id)
    .slice(0, 4);

  return (
    <ProductDetailClient
      product={product}
      relatedProducts={relatedProducts}
    />
  );
}

