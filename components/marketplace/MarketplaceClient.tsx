'use client';

// ==============================================================================
// CasaFarma - Catálogo e Busca Inteligente do Marketplace (Consumidor Final)
// Superfícies planas, chips de filtro de 44px e grelha 2/3/4 colunas.
// ==============================================================================

import React, { useMemo, useState } from 'react';
import { Check, FileText, Pill, Search, ShieldCheck, SlidersHorizontal, X } from 'lucide-react';
import type { DbProduct, DbPharmacyProfile } from '@/lib/db';
import ProductCard from './ProductCard';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { cn } from '@/lib/utils/cn';
import { formatQuantity } from '@/lib/utils/format';

interface Props {
  initialProducts: (DbProduct & { pharmacy: DbPharmacyProfile })[];
}

const selectClasses =
  'h-12 w-full rounded-md border border-border bg-surface-raised px-3 text-base text-ink';

export default function MarketplaceClient({ initialProducts }: Props) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMunicipality, setSelectedMunicipality] = useState<string>('ALL');
  const [selectedPresentation, setSelectedPresentation] = useState<string>('ALL');
  const [prescriptionFilter, setPrescriptionFilter] = useState<'ALL' | 'YES' | 'NO'>('ALL');
  const [minPrice, setMinPrice] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [sortBy, setSortBy] = useState<'RELEVANCE' | 'PRICE_ASC' | 'PRICE_DESC'>('RELEVANCE');

  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  const municipalities = useMemo(() => {
    const set = new Set<string>();
    initialProducts.forEach((p) => set.add(p.pharmacy.municipality));
    return Array.from(set).sort();
  }, [initialProducts]);

  const presentations = useMemo(() => {
    const set = new Set<string>();
    initialProducts.forEach((p) => set.add(p.presentation));
    return Array.from(set).sort();
  }, [initialProducts]);

  // Termos rápidos derivados do catálogo real na BD (sem lista estática).
  const frequentTerms = useMemo(() => {
    const terms: string[] = [];
    const seen = new Set<string>();
    const addTerm = (raw: string) => {
      const value = raw.trim();
      const key = value.toLowerCase();
      if (!value || seen.has(key)) return;
      seen.add(key);
      terms.push(value);
    };

    for (const product of initialProducts) {
      const primaryToken = product.name.split(/\s+/)[0] || '';
      if (primaryToken.length >= 4) addTerm(primaryToken);
      if (terms.length >= 5) break;
    }

    if (terms.length < 5) {
      for (const product of initialProducts) {
        addTerm(product.category);
        if (terms.length >= 5) break;
      }
    }

    return terms;
  }, [initialProducts]);

  const filteredProducts = useMemo(() => {
    return initialProducts
      .filter((product) => {
        if (searchTerm.trim()) {
          const query = searchTerm.toLowerCase().trim();
          const matchName = product.name.toLowerCase().includes(query);
          const matchActiveIngredient = product.activeIngredient.toLowerCase().includes(query);
          const matchCategory = product.category.toLowerCase().includes(query);
          const matchPharmacy = product.pharmacy.tradeName.toLowerCase().includes(query);

          if (!matchName && !matchActiveIngredient && !matchCategory && !matchPharmacy) {
            return false;
          }
        }

        if (
          selectedMunicipality !== 'ALL' &&
          product.pharmacy.municipality !== selectedMunicipality
        ) {
          return false;
        }

        if (selectedPresentation !== 'ALL' && product.presentation !== selectedPresentation) {
          return false;
        }

        if (prescriptionFilter === 'YES' && !product.requiresPrescription) return false;
        if (prescriptionFilter === 'NO' && product.requiresPrescription) return false;

        const parsedMin = parseFloat(minPrice);
        if (!isNaN(parsedMin) && product.price < parsedMin) return false;

        const parsedMax = parseFloat(maxPrice);
        if (!isNaN(parsedMax) && product.price > parsedMax) return false;

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'PRICE_ASC') return a.price - b.price;
        if (sortBy === 'PRICE_DESC') return b.price - a.price;
        return 0;
      });
  }, [
    initialProducts,
    searchTerm,
    selectedMunicipality,
    selectedPresentation,
    prescriptionFilter,
    minPrice,
    maxPrice,
    sortBy,
  ]);

  const handleClearFilters = () => {
    setSearchTerm('');
    setSelectedMunicipality('ALL');
    setSelectedPresentation('ALL');
    setPrescriptionFilter('ALL');
    setMinPrice('');
    setMaxPrice('');
    setSortBy('RELEVANCE');
  };

  const hasActiveFilters = Boolean(
    searchTerm ||
      selectedMunicipality !== 'ALL' ||
      selectedPresentation !== 'ALL' ||
      prescriptionFilter !== 'ALL' ||
      minPrice ||
      maxPrice
  );

  return (
    <div className="space-y-6">
      {/* Hero / busca principal */}
      <section className="rounded-lg border border-border bg-surface-alt p-5 sm:p-8">
        <div className="max-w-3xl space-y-4">
          <Badge tone="brand" icon={<ShieldCheck size={14} aria-hidden />}>
            Marketplace regulado · Angola
          </Badge>

          <h1 className="text-2xl font-bold leading-tight tracking-tight text-ink sm:text-3xl">
            Pesquise por nome comercial ou princípio ativo (DCI)
          </h1>

          <p className="max-w-2xl text-sm leading-relaxed text-text-secondary sm:text-base">
            Consulte preços em Kwanzas e disponibilidade de farmácias licenciadas pelo{' '}
            <strong className="font-medium text-ink">MINSA/ARMED</strong> em Luanda e nas
            restantes províncias.
          </p>

          <Input
            label="Pesquisar medicamento"
            placeholder="ex.: Paracetamol, Coartem, Amoxicilina…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            leadingIcon={<Search size={18} aria-hidden />}
            trailingSlot={
              searchTerm ? (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="flex h-9 w-9 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-surface-alt hover:text-ink"
                  aria-label="Limpar pesquisa"
                >
                  <X size={18} aria-hidden />
                </button>
              ) : undefined
            }
          />

          {frequentTerms.length > 0 ? (
            <div className="space-y-2">
              <span className="block text-sm font-medium text-text-muted">Buscas frequentes:</span>
              <div className="flex flex-wrap gap-2">
                {frequentTerms.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setSearchTerm(term)}
                    className="min-h-11 rounded-md border border-border bg-surface-raised px-3 text-sm font-medium text-text-secondary transition-colors hover:border-border-strong hover:text-ink"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* Controlos */}
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center justify-between gap-3 sm:justify-start">
          <Button
            variant="secondary"
            onClick={() => setIsMobileFilterOpen((open) => !open)}
            className="gap-2 sm:hidden"
            aria-expanded={isMobileFilterOpen}
            aria-controls="catalog-filters"
          >
            <SlidersHorizontal size={18} aria-hidden />
            {isMobileFilterOpen ? 'Ocultar filtros' : 'Filtros'}
            {hasActiveFilters && <span className="h-2 w-2 rounded-sm bg-brand" aria-hidden />}
          </Button>

          <p className="text-sm text-text-secondary">
            <strong className="font-bold text-ink">{formatQuantity(filteredProducts.length)}</strong>{' '}
            {filteredProducts.length === 1 ? 'medicamento' : 'medicamentos'}
          </p>
        </div>

        <label className="flex w-full items-center gap-2 text-sm text-text-secondary sm:w-auto">
          <span className="whitespace-nowrap">Ordenar por</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className={cn(selectClasses, 'min-w-0 flex-1 sm:w-44 sm:flex-none')}
          >
            <option value="RELEVANCE">Relevância</option>
            <option value="PRICE_ASC">Menor preço</option>
            <option value="PRICE_DESC">Maior preço</option>
          </select>
        </label>
      </Card>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        {/* Filtros */}
        <aside
          id="catalog-filters"
          className={cn(
            'space-y-5 rounded-lg border border-border bg-surface-raised p-5 lg:block',
            isMobileFilterOpen ? 'block' : 'hidden'
          )}
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-ink">Filtros</h2>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="min-h-11 text-sm font-medium text-brand hover:underline"
              >
                Limpar
              </button>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="filter-municipality" className="block text-sm font-medium text-ink">
              Município
            </label>
            <select
              id="filter-municipality"
              value={selectedMunicipality}
              onChange={(e) => setSelectedMunicipality(e.target.value)}
              className={selectClasses}
            >
              <option value="ALL">Todos os municípios</option>
              {municipalities.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-ink">Controlo sanitário</legend>
            <div className="space-y-2">
              {[
                { value: 'ALL' as const, label: 'Todos', icon: <Pill size={16} aria-hidden /> },
                { value: 'NO' as const, label: 'Venda livre (OTC)', icon: <Check size={16} aria-hidden /> },
                { value: 'YES' as const, label: 'Receita obrigatória', icon: <FileText size={16} aria-hidden /> },
              ].map((option) => {
                const selected = prescriptionFilter === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setPrescriptionFilter(option.value)}
                    className={cn(
                      'flex min-h-11 w-full items-center gap-2 rounded-md border px-3 text-sm font-medium transition-colors',
                      selected
                        ? 'border-brand bg-brand-tint text-brand'
                        : 'border-border bg-surface-raised text-text-secondary hover:bg-surface-alt'
                    )}
                  >
                    {option.icon}
                    <span>{option.label}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="space-y-2">
            <span className="block text-sm font-medium text-ink">Faixa de preço (AOA)</span>
            <div className="grid grid-cols-2 gap-2">
              <Input
                label="Mínimo"
                type="number"
                inputMode="numeric"
                min={0}
                placeholder="0"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
              />
              <Input
                label="Máximo"
                type="number"
                inputMode="numeric"
                min={0}
                placeholder="100000"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="filter-presentation" className="block text-sm font-medium text-ink">
              Forma farmacêutica
            </label>
            <select
              id="filter-presentation"
              value={selectedPresentation}
              onChange={(e) => setSelectedPresentation(e.target.value)}
              className={selectClasses}
            >
              <option value="ALL">Todas as apresentações</option>
              {presentations.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <Alert tone="info" icon={<ShieldCheck size={18} aria-hidden />} title="Garantia sanitária">
            Todos os produtos listados pertencem a farmácias com alvará comercial e licença
            de funcionamento verificados.
          </Alert>
        </aside>

        {/* Grelha de produtos */}
        <section className="min-w-0" aria-live="polite">
          {filteredProducts.length === 0 ? (
            <Card className="space-y-3 p-10 text-center">
              <Search size={36} className="mx-auto text-gray-decor" aria-hidden />
              <h3 className="text-base font-bold text-ink">Nenhum medicamento encontrado</h3>
              <p className="mx-auto max-w-sm text-sm text-text-secondary">
                Tente pesquisar pelo princípio ativo ou limpar os filtros aplicados.
              </p>
              <Button onClick={handleClearFilters} className="mx-auto">
                Limpar filtros
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:gap-4 xl:grid-cols-3">
              {filteredProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}

          <Alert
            tone="info"
            icon={<ShieldCheck size={18} aria-hidden />}
            className="mt-6"
          >
            A informação neste site não substitui o aconselhamento de um farmacêutico ou
            médico.
          </Alert>
        </section>
      </div>
    </div>
  );
}
