'use client';

// ==============================================================================
// CasaFarma - Cartão do Produto no Marketplace (Mobile-First)
// Superfície plana, borda quente, preço tabular e selo de verificação.
// ==============================================================================

import React, { useState } from 'react';
import Link from 'next/link';
import { Check, ChevronRight, FileText, MapPin, Package, Plus } from 'lucide-react';
import type { DbProduct, DbPharmacyProfile } from '@/lib/db';
import { useCart } from '@/lib/cart/CartContext';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { VerificationBadge } from '@/components/ui/VerificationBadge';
import { cn } from '@/lib/utils/cn';
import { formatKz, formatQuantity } from '@/lib/utils/format';

interface Props {
  product: DbProduct & { pharmacy: DbPharmacyProfile };
  /** Evita repetir o link para a própria farmácia na sua página pública. */
  showPharmacyLink?: boolean;
}

export default function ProductCard({ product, showPharmacyLink = true }: Props) {
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    addItem({
      productId: product.id,
      name: product.name,
      dosage: product.dosage,
      presentation: product.presentation,
      price: product.price,
      requiresPrescription: product.requiresPrescription,
      imageUrl: product.imageUrl,
      pharmacyId: product.pharmacy.id,
      pharmacyName: product.pharmacy.tradeName,
      pharmacyProvince: product.pharmacy.province,
      pharmacyMunicipality: product.pharmacy.municipality,
    });

    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  const isOutOfStock = product.stock <= 0;
  const isLowStock = product.stock > 0 && product.stock <= 5;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-lg border border-border bg-surface-raised transition-colors hover:border-border-strong">
      <Link href={`/marketplace/${product.id}`} className="flex flex-1 flex-col p-4">
        {/* Imagem */}
        <div className="relative mb-3 aspect-square w-full overflow-hidden rounded-md bg-surface-alt">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={product.imageUrl}
            alt={`${product.name} — ${product.dosage}, ${product.presentation}`}
            width={400}
            height={400}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />

          {product.requiresPrescription ? (
            <Badge
              tone="warning"
              size="sm"
              icon={<FileText size={12} aria-hidden />}
              className="absolute left-2 top-2"
            >
              Receita obrigatória
            </Badge>
          ) : null}

          {isOutOfStock ? (
            <Badge tone="danger" size="sm" className="absolute bottom-2 right-2">
              Esgotado
            </Badge>
          ) : isLowStock ? (
            <Badge
              tone="warning"
              size="sm"
              icon={<Package size={12} aria-hidden />}
              className="absolute bottom-2 right-2"
            >
              Stock: {formatQuantity(product.stock)} un.
            </Badge>
          ) : null}
        </div>

        {/* Informação farmacêutica */}
        <div className="flex flex-1 flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-2 text-sm text-text-muted">
            <span className="truncate">{product.presentation}</span>
            <span className="shrink-0 font-medium text-text-secondary">{product.dosage}</span>
          </div>

          <h3 className="line-clamp-2 text-base font-bold leading-snug text-ink transition-colors group-hover:text-brand">
            {product.name}
          </h3>

          <p className="line-clamp-1 font-mono text-xs text-text-secondary">
            DCI: {product.activeIngredient}
          </p>

          {/* Bloco fixo no fundo: garante o alinhamento entre cartões */}
          <div className="mt-auto space-y-2 pt-2">
            <div className="border-t border-border pt-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-text-muted">Vendido por</span>
                <VerificationBadge
                  pharmacy={product.pharmacy}
                  variant="compact"
                  className="shrink-0"
                />
              </div>
              <span className="mt-0.5 block truncate text-sm font-medium text-ink">
                {product.pharmacy.tradeName}
              </span>
            </div>

            <p className="flex items-center gap-1 text-xs text-text-muted">
              <MapPin size={12} className="shrink-0" aria-hidden />
              <span className="truncate">
                {product.pharmacy.municipality}, {product.pharmacy.province}
              </span>
            </p>

            <p
              className={cn(
                'flex items-center gap-1 text-xs font-medium',
                product.requiresPrescription ? 'text-warning' : 'text-success'
              )}
            >
              {product.requiresPrescription ? (
                <FileText size={12} className="shrink-0" aria-hidden />
              ) : (
                <Check size={12} className="shrink-0" aria-hidden />
              )}
              <span className="truncate">
                {product.requiresPrescription ? 'Receita no checkout' : 'Venda livre (OTC)'}
              </span>
            </p>
          </div>
        </div>
      </Link>

      {/* Preço e ação */}
      <div className="border-t border-border p-4">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <span className="shrink-0 text-xs font-medium uppercase tracking-wide text-text-muted">
            Preço
          </span>
          <span className="truncate text-lg font-bold tabular-nums text-ink">
            {formatKz(product.price)}
          </span>
        </div>

        <Button
          variant={added ? 'primary' : 'secondary'}
          onClick={handleAddToCart}
          disabled={isOutOfStock}
          className="w-full gap-1.5 px-3"
          aria-label={`Adicionar ${product.name} ao carrinho`}
        >
          {added ? <Check size={16} aria-hidden /> : <Plus size={16} aria-hidden />}
          <span className="truncate">
            {added ? 'Adicionado' : isOutOfStock ? 'Esgotado' : 'Adicionar'}
          </span>
        </Button>

        {showPharmacyLink && (
          <Link
            href={`/pharmacies/${product.pharmacy.id}`}
            className="mt-1 inline-flex min-h-11 w-full items-center justify-center gap-1 text-xs font-medium text-brand hover:underline"
          >
            Ver farmácia
            <ChevronRight size={12} aria-hidden />
          </Link>
        )}
      </div>
    </article>
  );
}
