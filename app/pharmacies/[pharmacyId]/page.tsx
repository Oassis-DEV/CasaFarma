// ==============================================================================
// CasaFarma - Perfil público de farmácia verificada
// Só farmácias APPROVED são visíveis; mostra licenças, RT/OFA e catálogo ativo.
// ==============================================================================

import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import {
  ArrowLeft,
  Building2,
  Clock,
  Mail,
  MapPin,
  Package,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { db } from '@/lib/db';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { VerificationBadge } from '@/components/ui/VerificationBadge';
import ProductCard from '@/components/marketplace/ProductCard';
import { buttonClasses } from '@/components/ui/Button';
import { formatDate } from '@/lib/utils/format';

export const instant = false;

interface Props {
  params: Promise<{ pharmacyId: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { pharmacyId } = await params;
  const pharmacy = await db.pharmacyProfile.findById(pharmacyId);

  if (!pharmacy || pharmacy.statusVerificacao !== 'APPROVED') {
    return { title: 'Farmácia não encontrada | CasaFarma Angola' };
  }

  return {
    title: `${pharmacy.tradeName} — Farmácia verificada | CasaFarma Angola`,
    description: `${pharmacy.tradeName} em ${pharmacy.municipality}, ${pharmacy.province}. Alvará ${pharmacy.alvaraComercialNumber} e licença MINSA ${pharmacy.licencaMinsaNumber}. Responsável técnico: ${pharmacy.responsavelTecnico} (${pharmacy.carteiraProfissional}).`,
  };
}

export default async function PharmacyPublicPage({ params }: Props) {
  await connection();
  const { pharmacyId } = await params;

  const pharmacy = await db.pharmacyProfile.findById(pharmacyId);
  if (!pharmacy || pharmacy.statusVerificacao !== 'APPROVED') {
    notFound();
  }

  const products = (await db.product.listByPharmacy(pharmacy.id))
    .filter((product) => product.isActive)
    .map((product) => ({ ...product, pharmacy }));

  return (
    <div className="space-y-6">
      <Link
        href="/marketplace"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-brand hover:underline"
      >
        <ArrowLeft size={16} aria-hidden />
        Voltar ao catálogo
      </Link>

      {/* Cabeçalho da farmácia */}
      <Card className="space-y-5 p-5 sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="flex items-start gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-brand text-surface">
              <Building2 size={22} aria-hidden />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
                  {pharmacy.tradeName}
                </h1>
                <Badge
                  tone={pharmacy.isOpen ? 'success' : 'neutral'}
                  size="sm"
                  icon={<Clock size={12} aria-hidden />}
                >
                  {pharmacy.isOpen ? 'Aberta' : 'Fechada'}
                </Badge>
              </div>
              <p className="mt-0.5 text-sm text-text-secondary">{pharmacy.legalName}</p>
              <p className="mt-1 flex items-start gap-1.5 text-sm text-text-secondary">
                <MapPin size={15} className="mt-0.5 shrink-0 text-text-muted" aria-hidden />
                <span>
                  {pharmacy.street}
                  {pharmacy.referencePoint ? ` · Ref.: ${pharmacy.referencePoint}` : ''}
                  <span className="block text-text-muted">
                    {pharmacy.municipality}, {pharmacy.province}
                  </span>
                </span>
              </p>
            </div>
          </div>

          <div className="shrink-0">
            <VerificationBadge pharmacy={pharmacy} variant="compact" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-border pt-4 sm:grid-cols-4">
          <Stat label="Produtos ativos" value={String(products.length)} icon={<Package size={15} aria-hidden />} />
          <Stat label="Província" value={pharmacy.province} icon={<MapPin size={15} aria-hidden />} />
          <Stat label="Município" value={pharmacy.municipality} icon={<MapPin size={15} aria-hidden />} />
          <Stat
            label="Verificada em"
            value={formatDate(pharmacy.verifiedAt)}
            icon={<ShieldCheck size={15} aria-hidden />}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-border pt-4 text-sm sm:grid-cols-3">
          {pharmacy.contactPhone && (
            <a
              href={`tel:${pharmacy.contactPhone}`}
              className="inline-flex min-h-11 items-center gap-1.5 text-brand hover:underline"
            >
              <Phone size={15} aria-hidden />
              {pharmacy.contactPhone}
            </a>
          )}
          {pharmacy.contactEmail && (
            <a
              href={`mailto:${pharmacy.contactEmail}`}
              className="inline-flex min-h-11 items-center gap-1.5 break-all text-brand hover:underline"
            >
              <Mail size={15} aria-hidden />
              {pharmacy.contactEmail}
            </a>
          )}
          <span className="inline-flex min-h-11 items-center gap-1.5 text-text-secondary">
            <ShieldCheck size={15} aria-hidden />
            Licenças confirmadas pelo MINSA/ARMED
          </span>
        </div>
      </Card>

      {/* Dados regulatórios */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="space-y-3 p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-ink">
            Dados de licenciamento
          </h2>
          <dl className="divide-y divide-border text-sm">
            <DataRow label="NIF da farmácia" value={pharmacy.nif} mono />
            <DataRow label="Alvará comercial" value={pharmacy.alvaraComercialNumber} mono />
            <DataRow label="Licença MINSA / ARMED" value={pharmacy.licencaMinsaNumber} mono />
            <DataRow label="Responsável técnico" value={pharmacy.responsavelTecnico} />
            <DataRow label="Carteira profissional OFA" value={pharmacy.carteiraProfissional} mono />
            <DataRow label="Estado de verificação" value="Aprovada" />
          </dl>
        </Card>

        <Card className="space-y-3 p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-ink">
            Garantia CasaFarma
          </h2>
          <Alert tone="info" icon={<ShieldCheck size={18} aria-hidden />} title="Farmácia verificada">
            Esta farmácia apresenta alvará comercial, licença de funcionamento MINSA e
            responsável técnico inscrito na Ordem dos Farmacêuticos de Angola.
          </Alert>
          <p className="text-xs leading-relaxed text-text-muted">
            Todos os medicamentos desta página pertencem ao inventário ativo da farmácia.
            Medicamentos sujeitos a receita médica exigem validação pelo farmacêutico RT antes
            da dispensa.
          </p>
        </Card>
      </div>

      {/* Catálogo */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-ink">Medicamentos disponíveis</h2>
            <p className="text-sm text-text-muted">
              {products.length === 1
                ? '1 produto ativo nesta farmácia.'
                : `${products.length} produtos ativos nesta farmácia.`}
            </p>
          </div>
          <Link href="/marketplace" className={buttonClasses({ variant: 'secondary' })}>
            Explorar catálogo completo
          </Link>
        </div>

        {products.length === 0 ? (
          <Card>
            <EmptyState
              icon={<Package size={28} aria-hidden />}
              title="Sem medicamentos disponíveis"
              description="Esta farmácia não tem produtos ativos neste momento. Explore o catálogo para encontrar alternativas verificadas."
              action={
                <Link href="/marketplace" className={buttonClasses({ className: 'gap-2' })}>
                  <Package size={16} aria-hidden />
                  Ver catálogo
                </Link>
              }
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 items-start gap-3 min-[480px]:grid-cols-2 sm:gap-4 xl:grid-cols-3">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} showPharmacyLink={false} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <span className="flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-text-muted">
        {icon}
        {label}
      </span>
      <span className="mt-0.5 block truncate text-sm font-bold text-ink">{value}</span>
    </div>
  );
}

function DataRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
      <dt className="text-xs text-text-muted">{label}</dt>
      <dd className={mono ? 'font-mono text-sm font-medium text-ink' : 'text-sm font-medium text-ink'}>
        {value}
      </dd>
    </div>
  );
}
