'use client';

// ==============================================================================
// CasaFarma - Detalhes do Produto (Client Component)
// Informação farmacêutica completa, selo de verificação e disclaimer médico.
// ==============================================================================

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Check,
  ChevronRight,
  FileText,
  Lock,
  MapPin,
  Minus,
  Package,
  Plus,
  ShoppingCart,
  ShieldCheck,
} from 'lucide-react';
import type { DbProduct, DbPharmacyProfile } from '@/lib/db';
import { useCart } from '@/lib/cart/CartContext';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { VerificationBadge } from '@/components/ui/VerificationBadge';
import { formatKz, formatQuantity } from '@/lib/utils/format';

type ProductWithPharmacy = DbProduct & { pharmacy: DbPharmacyProfile };

interface Props {
  product: ProductWithPharmacy;
  relatedProducts: ProductWithPharmacy[];
}

export default function ProductDetailClient({ product, relatedProducts }: Props) {
  const { addItem } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  const handleAddToCart = () => {
    addItem(
      {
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
      },
      quantity
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  const isOutOfStock = product.stock <= 0;

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav aria-label="Trilho de navegação" className="flex flex-wrap items-center gap-1.5 text-sm text-text-muted">
        <Link href="/marketplace" className="font-medium text-brand hover:underline">
          Catálogo
        </Link>
        <ChevronRight size={14} aria-hidden />
        <span className="max-w-[220px] truncate font-medium text-text-secondary sm:max-w-none">
          {product.name}
        </span>
      </nav>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-10">
        {/* Imagem */}
        <div>
          <div className="relative aspect-square w-full overflow-hidden rounded-lg border border-border bg-surface-raised">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={product.imageUrl}
              alt={`${product.name} — ${product.dosage}, ${product.presentation}`}
              width={800}
              height={800}
              className="h-full w-full object-cover"
            />
            {product.requiresPrescription && (
              <Badge
                tone="warning"
                icon={<FileText size={14} aria-hidden />}
                className="absolute left-3 top-3"
              >
                Receita obrigatória
              </Badge>
            )}
          </div>
        </div>

        {/* Informação */}
        <div className="space-y-5">
          {product.requiresPrescription ? (
            <Alert
              tone="warning"
              icon={<FileText size={18} aria-hidden />}
              title="Medicamento sujeito a receita médica"
            >
              De acordo com as normas da <strong className="text-ink">ARMED/MINSA</strong>, a
              aquisição exige receita médica válida. O upload será solicitado no checkout e a
              receita é visível apenas para a farmácia e para o auditor.
            </Alert>
          ) : (
            <p className="flex items-center gap-1.5 text-sm font-medium text-success">
              <Check size={16} aria-hidden />
              Medicamento de venda livre (OTC)
            </p>
          )}

          <div className="space-y-2">
            <h1 className="text-2xl font-bold leading-tight tracking-tight text-ink sm:text-3xl">
              {product.name}
            </h1>
            <p className="inline-block rounded-md border border-brand/20 bg-brand-tint px-3 py-1 font-mono text-sm text-brand">
              DCI: {product.activeIngredient}
            </p>
          </div>

          {/* Dados farmacêuticos */}
          <dl className="grid grid-cols-2 gap-3">
            <DataBox label="Dosagem" value={product.dosage} />
            <DataBox label="Apresentação" value={product.presentation} />
            <DataBox label="Categoria" value={product.category} />
            <div className="rounded-md border border-border bg-surface-raised p-3">
              <dt className="text-xs font-medium uppercase tracking-wide text-text-muted">
                Disponibilidade
              </dt>
              <dd className="mt-1">
                <Badge
                  tone={isOutOfStock ? 'danger' : product.stock <= 5 ? 'warning' : 'success'}
                  size="sm"
                  icon={<Package size={12} aria-hidden />}
                >
                  {isOutOfStock
                    ? 'Esgotado'
                    : product.stock <= 5
                      ? `Stock: ${formatQuantity(product.stock)} un.`
                      : `Disponível: ${formatQuantity(product.stock)} un.`}
                </Badge>
              </dd>
            </div>
          </dl>

          {product.description && (
            <div className="space-y-1">
              <h2 className="text-sm font-bold uppercase tracking-wider text-ink">
                Descrição / indicação terapêutica
              </h2>
              <p className="text-sm leading-relaxed text-text-secondary">{product.description}</p>
            </div>
          )}

          {/* Preço e quantidade */}
          <Card className="space-y-4 p-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="min-w-0">
                <span className="block text-xs font-medium uppercase tracking-wide text-text-muted">
                  Preço unitário
                </span>
                <span className="block truncate text-lg font-bold tabular-nums text-ink">
                  {formatKz(product.price)}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  disabled={quantity <= 1}
                  className="flex h-11 w-11 items-center justify-center rounded-md border border-border text-ink transition-colors hover:bg-surface-alt disabled:pointer-events-none disabled:text-text-muted"
                  aria-label="Diminuir quantidade"
                >
                  <Minus size={18} aria-hidden />
                </button>
                <span className="w-10 text-center text-base font-bold text-ink" aria-live="polite">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity(Math.min(product.stock, quantity + 1))}
                  disabled={quantity >= product.stock}
                  className="flex h-11 w-11 items-center justify-center rounded-md border border-border text-ink transition-colors hover:bg-surface-alt disabled:pointer-events-none disabled:text-text-muted"
                  aria-label="Aumentar quantidade"
                >
                  <Plus size={18} aria-hidden />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-sm text-text-secondary">
              <span>Subtotal</span>
              <span className="font-bold tabular-nums text-ink">
                {formatKz(product.price * quantity)}
              </span>
            </div>

            <Button
              variant="primary"
              size="lg"
              onClick={handleAddToCart}
              disabled={isOutOfStock}
              className="w-full gap-2"
            >
              {isOutOfStock ? (
                <Package size={18} aria-hidden />
              ) : added ? (
                <Check size={18} aria-hidden />
              ) : (
                <ShoppingCart size={18} aria-hidden />
              )}
              <span>
                {isOutOfStock
                  ? 'Produto esgotado'
                  : added
                    ? 'Adicionado ao carrinho'
                    : `Adicionar ${quantity} ao carrinho`}
              </span>
            </Button>

            {product.requiresPrescription && (
              <p className="flex items-start gap-1.5 text-xs text-text-muted">
                <Lock size={12} className="mt-0.5 shrink-0" aria-hidden />
                A receita será solicitada no checkout. Apenas a farmácia e o auditor têm
                acesso ao ficheiro.
              </p>
            )}
          </Card>

          {/* Farmácia */}
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="block text-xs font-medium uppercase tracking-wide text-text-muted">
                  Vendido por
                </span>
                <h2 className="text-base font-bold text-ink">{product.pharmacy.tradeName}</h2>
                <p className="text-sm text-text-secondary">{product.pharmacy.legalName}</p>
                <Link
                  href={`/pharmacies/${product.pharmacy.id}`}
                  className="mt-1 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand hover:underline"
                >
                  Ver perfil da farmácia
                  <ChevronRight size={14} aria-hidden />
                </Link>
              </div>
            </div>

            <VerificationBadge pharmacy={product.pharmacy} variant="full" />

            <p className="flex items-start gap-1.5 text-sm text-text-secondary">
              <MapPin size={16} className="mt-0.5 shrink-0 text-text-muted" aria-hidden />
              <span>
                {product.pharmacy.street}
                {product.pharmacy.referencePoint ? ` · Ref.: ${product.pharmacy.referencePoint}` : ''}
                <span className="block text-text-muted">
                  {product.pharmacy.municipality}, {product.pharmacy.province}
                </span>
              </span>
            </p>
          </div>

          <Alert tone="info" icon={<ShieldCheck size={18} aria-hidden />}>
            A informação neste site não substitui o aconselhamento de um farmacêutico ou
            médico.
          </Alert>
        </div>
      </div>

      {/* Relacionados */}
      {relatedProducts.length > 0 && (
        <section className="space-y-3 pt-2">
          <h2 className="text-base font-bold text-ink">Mais desta farmácia</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {relatedProducts.map((rel) => (
              <Link
                key={rel.id}
                href={`/marketplace/${rel.id}`}
                className="flex h-full flex-col rounded-lg border border-border bg-surface-raised p-3 transition-colors hover:border-border-strong"
              >
                <div className="relative mb-2 aspect-square overflow-hidden rounded-md bg-surface-alt">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={rel.imageUrl}
                    alt={`${rel.name} — ${rel.dosage}`}
                    width={300}
                    height={300}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                  {rel.requiresPrescription && (
                    <Badge
                      tone="warning"
                      size="sm"
                      icon={<FileText size={10} aria-hidden />}
                      className="absolute left-1.5 top-1.5"
                    >
                      Receita
                    </Badge>
                  )}
                </div>
                <h3 className="line-clamp-2 min-h-10 text-sm font-bold text-ink">{rel.name}</h3>
                <p className="line-clamp-1 font-mono text-xs text-text-muted">
                  {rel.activeIngredient}
                </p>
                <p className="mt-auto pt-1 text-sm font-bold tabular-nums text-ink">
                  {formatKz(rel.price)}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function DataBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-surface-raised p-3">
      <dt className="text-xs font-medium uppercase tracking-wide text-text-muted">{label}</dt>
      <dd className="mt-1 text-sm font-medium text-ink">{value}</dd>
    </div>
  );
}
