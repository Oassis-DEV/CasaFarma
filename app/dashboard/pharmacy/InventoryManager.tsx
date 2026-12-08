'use client';

// ==============================================================================
// CasaFarma - Gestão de Inventário e Catálogo de Medicamentos (CRUD + Paginação)
// ==============================================================================

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { DbProduct } from '@/lib/db';
import { deleteProductAction } from '@/app/actions/pharmacy';
import ProductFormModal from './ProductFormModal';
import { useRouter } from 'next/navigation';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/utils/cn';
import { formatKz } from '@/lib/utils/format';

interface Props {
  initialProducts: DbProduct[];
  pharmacyId: string;
}

const ITEMS_PER_PAGE = 5;

export default function InventoryManager({ initialProducts }: Props) {
  const router = useRouter();
  const [products, setProducts] = useState<DbProduct[]>(initialProducts);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterLowStock, setFilterLowStock] = useState(false);
  const [filterPrescription, setFilterPrescription] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  // Controle de Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<DbProduct | null>(null);

  const [loadingDeleteId, setLoadingDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(
    null
  );

  // Cálculos rápidos de inventário
  const totalItems = products.length;
  const lowStockCount = products.filter((p) => p.stock < 15).length;
  const prescriptionCount = products.filter((p) => p.requiresPrescription).length;
  const totalStockValue = products.reduce((acc, p) => acc + p.price * p.stock, 0);

  // Filtragem dos produtos
  const filteredProducts = products.filter((p) => {
    if (filterLowStock && p.stock >= 15) return false;
    if (filterPrescription && !p.requiresPrescription) return false;

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const matchName = p.name.toLowerCase().includes(q);
      const matchIngredient = p.activeIngredient.toLowerCase().includes(q);
      const matchCategory = p.category.toLowerCase().includes(q);
      return matchName || matchIngredient || matchCategory;
    }

    return true;
  });

  // Paginação
  const totalPages = Math.ceil(filteredProducts.length / ITEMS_PER_PAGE) || 1;
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const hasActiveFilters = Boolean(searchTerm || filterLowStock || filterPrescription);

  const handleOpenAdd = () => {
    setEditingProduct(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (product: DbProduct) => {
    setEditingProduct(product);
    setIsModalOpen(true);
  };

  const handleDelete = async (productId: string, productName: string) => {
    if (
      !confirm(`Tem a certeza de que deseja remover o medicamento "${productName}" do inventário?`)
    ) {
      return;
    }

    setLoadingDeleteId(productId);
    setFeedback(null);
    try {
      const res = await deleteProductAction(productId);
      if (res.success) {
        setProducts((prev) => prev.filter((p) => p.id !== productId));
        setFeedback({
          text: res.message || 'Medicamento removido com sucesso.',
          type: 'success',
        });
        router.refresh();
      } else {
        setFeedback({ text: res.message || 'Erro ao remover medicamento.', type: 'error' });
      }
    } catch {
      setFeedback({ text: 'Falha de comunicação ao remover produto.', type: 'error' });
    } finally {
      setLoadingDeleteId(null);
    }
  };

  const handleModalSuccess = (msg: string) => {
    setFeedback({ text: msg, type: 'success' });
    router.refresh();
  };

  return (
    <div className="space-y-6">
      {/* Toast Feedback */}
      {feedback && (
        <Alert
          tone={feedback.type === 'success' ? 'success' : 'danger'}
          icon={
            feedback.type === 'success' ? (
              <CheckCircle2 size={18} aria-hidden />
            ) : (
              <AlertTriangle size={18} aria-hidden />
            )
          }
          className="items-start"
        >
          <div className="flex items-start justify-between gap-3">
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Fechar mensagem"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-current hover:bg-surface-raised/60"
            >
              <X size={16} aria-hidden />
            </button>
          </div>
        </Alert>
      )}

      {/* KPI Strip do Inventário */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-text-muted">
            <Package size={14} aria-hidden />
            Medicamentos em catálogo
          </span>
          <div className="mt-1 text-2xl font-bold tabular-nums text-ink">{totalItems} itens</div>
          <span className="mt-0.5 block text-xs text-text-muted">
            Geridos pela farmácia
          </span>
        </Card>

        <button
          type="button"
          onClick={() => {
            setFilterLowStock(!filterLowStock);
            setCurrentPage(1);
          }}
          aria-pressed={filterLowStock}
          className={cn(
            'rounded-lg border p-5 text-left transition-colors',
            filterLowStock
              ? 'border-danger/40 bg-danger-tint'
              : 'border-border bg-surface-raised hover:border-danger/30'
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-danger">
              <AlertTriangle size={14} aria-hidden />
              Stock baixo (&lt; 15 un.)
            </span>
            <span className="text-xs font-medium text-danger">
              {filterLowStock ? 'Filtrado' : 'Filtrar'}
            </span>
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-danger">{lowStockCount}</div>
          <span className="mt-0.5 block text-xs font-medium text-danger">
            Itens com risco de rutura de stock
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setFilterPrescription(!filterPrescription);
            setCurrentPage(1);
          }}
          aria-pressed={filterPrescription}
          className={cn(
            'rounded-lg border p-5 text-left transition-colors',
            filterPrescription
              ? 'border-warning/40 bg-warning-tint'
              : 'border-border bg-surface-raised hover:border-warning/30'
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-warning">
              <FileText size={14} aria-hidden />
              Exigem receita (MSRM)
            </span>
            <span className="text-xs font-medium text-warning">
              {filterPrescription ? 'Filtrado' : 'Filtrar'}
            </span>
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-warning">
            {prescriptionCount}
          </div>
          <span className="mt-0.5 block text-xs font-medium text-warning">
            Substâncias sob controlo do MINSA
          </span>
        </button>

        <Card className="p-5">
          <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-text-muted">
            <Wallet size={14} aria-hidden />
            Valor estimado do stock
          </span>
          <div className="mt-1 text-2xl font-bold tabular-nums text-brand">
            {formatKz(totalStockValue)}
          </div>
          <span className="mt-0.5 block text-xs text-text-muted">
            Preço de venda ao público
          </span>
        </Card>
      </div>

      {/* Barra de Ações, Busca e Filtros */}
      <Card className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-base font-bold tracking-tight text-ink">
              Catálogo de medicamentos da farmácia
            </h3>
            <p className="mt-0.5 text-xs text-text-muted">
              Cada produto é auditado para dispensação sanitária em conformidade com as regras do
              MINSA.
            </p>
          </div>

          <Button onClick={handleOpenAdd} className="shrink-0 gap-1.5">
            <Plus size={16} aria-hidden />
            Adicionar novo medicamento
          </Button>
        </div>

        {/* Linha de Busca e Filtros Ativos */}
        <div className="flex flex-col items-stretch gap-3 pt-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
              aria-hidden
            />
            <input
              type="search"
              aria-label="Pesquisar medicamentos"
              placeholder="Pesquisar por nome comercial, princípio ativo (DCI) ou categoria…"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="h-11 w-full rounded-md border border-border bg-surface-alt pl-9 pr-4 text-base text-ink outline-none placeholder:text-text-muted focus:border-brand focus:bg-surface-raised"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={filterLowStock}
              onClick={() => {
                setFilterLowStock(!filterLowStock);
                setCurrentPage(1);
              }}
              className={cn(
                'inline-flex min-h-11 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors',
                filterLowStock
                  ? 'border-danger bg-danger text-surface'
                  : 'border-border-strong bg-surface-alt text-text-secondary hover:text-ink'
              )}
            >
              <AlertTriangle size={14} aria-hidden />
              Stock baixo ({lowStockCount})
            </button>

            <button
              type="button"
              aria-pressed={filterPrescription}
              onClick={() => {
                setFilterPrescription(!filterPrescription);
                setCurrentPage(1);
              }}
              className={cn(
                'inline-flex min-h-11 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors',
                filterPrescription
                  ? 'border-warning bg-warning text-surface'
                  : 'border-border-strong bg-surface-alt text-text-secondary hover:text-ink'
              )}
            >
              <FileText size={14} aria-hidden />
              Exige receita ({prescriptionCount})
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setFilterLowStock(false);
                  setFilterPrescription(false);
                  setCurrentPage(1);
                }}
                className="inline-flex min-h-11 items-center rounded-md px-2.5 text-xs text-text-muted transition-colors hover:text-ink"
              >
                Limpar
              </button>
            )}
          </div>
        </div>

        {/* Tabela de Produtos */}
        <div className="overflow-x-auto pt-2">
          <table className="min-w-full divide-y divide-border text-left text-sm">
            <thead className="bg-surface-alt text-xs font-bold uppercase tracking-wider text-text-secondary">
              <tr>
                <th className="px-4 py-3">Medicamento / apresentação</th>
                <th className="px-4 py-3">Princípio ativo (DCI)</th>
                <th className="px-4 py-3">Preço (AOA)</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3">Classificação MINSA</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-surface-raised">
              {paginatedProducts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-text-muted">
                    Nenhum medicamento encontrado para os critérios pesquisados.
                  </td>
                </tr>
              ) : (
                paginatedProducts.map((p) => {
                  const isLow = p.stock < 15;
                  const isCritical = p.stock <= 5;

                  return (
                    <tr key={p.id} className="transition-colors hover:bg-surface-alt/80">
                      {/* Nome Comercial e Apresentação */}
                      <td className="px-4 py-4">
                        <div className="text-sm font-bold text-ink">{p.name}</div>
                        <div className="text-xs text-text-muted">
                          {p.presentation} •{' '}
                          <span className="font-semibold text-text-secondary">{p.dosage}</span>
                        </div>
                        <span className="mt-0.5 block text-xs font-medium text-text-muted">
                          {p.category}
                        </span>
                      </td>

                      {/* Princípio Ativo (DCI) */}
                      <td className="px-4 py-4">
                        <span className="inline-block rounded-sm border border-border bg-surface-alt px-2 py-1 font-mono text-xs font-medium text-ink">
                          {p.activeIngredient}
                        </span>
                      </td>

                      {/* Preço em Kwanzas */}
                      <td className="whitespace-nowrap px-4 py-4 text-sm font-bold text-ink">
                        {formatKz(p.price)}
                      </td>

                      {/* Quantidade em Stock */}
                      <td className="whitespace-nowrap px-4 py-4">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              'text-sm font-bold tabular-nums',
                              isCritical
                                ? 'text-danger'
                                : isLow
                                  ? 'text-warning'
                                  : 'text-ink'
                            )}
                          >
                            {p.stock} un.
                          </span>
                          {isLow && (
                            <Badge tone={isCritical ? 'danger' : 'warning'} size="sm">
                              {isCritical ? 'Crítico' : 'Baixo'}
                            </Badge>
                          )}
                        </div>
                      </td>

                      {/* Classificação Regulatória MINSA */}
                      <td className="px-4 py-4">
                        {p.requiresPrescription ? (
                          <Badge tone="warning" size="sm" icon={<FileText size={12} aria-hidden />}>
                            Receita obrigatória (MSRM)
                          </Badge>
                        ) : (
                          <Badge tone="brand" size="sm" icon={<Package size={12} aria-hidden />}>
                            Venda livre (OTC)
                          </Badge>
                        )}
                      </td>

                      {/* Ações */}
                      <td className="whitespace-nowrap px-4 py-4 text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(p)}
                            aria-label={`Editar ${p.name}`}
                            className="inline-flex min-h-11 items-center gap-1 rounded-md bg-surface-alt px-3 text-xs font-medium text-ink transition-colors hover:bg-surface"
                          >
                            <Pencil size={14} aria-hidden />
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p.id, p.name)}
                            disabled={loadingDeleteId === p.id}
                            aria-label={`Eliminar ${p.name}`}
                            className="inline-flex min-h-11 items-center gap-1 rounded-md border border-danger/30 bg-danger-tint px-3 text-xs font-medium text-danger transition-colors hover:bg-danger hover:text-surface disabled:opacity-50"
                          >
                            <Trash2 size={14} aria-hidden />
                            {loadingDeleteId === p.id ? 'A eliminar…' : 'Eliminar'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Paginação */}
        <div className="flex flex-col items-center justify-between gap-3 border-t border-border pt-4 text-sm text-text-secondary sm:flex-row">
          <div>
            A mostrar <strong className="text-ink">{paginatedProducts.length}</strong> de{' '}
            <strong className="text-ink">{filteredProducts.length}</strong> medicamentos
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              disabled={currentPage === 1}
              className="inline-flex min-h-11 items-center gap-1 rounded-md border border-border-strong bg-surface-raised px-3 text-xs font-medium transition-colors hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={14} aria-hidden />
              Anterior
            </button>

            <span className="px-3 font-mono text-xs font-bold text-ink">
              Página {currentPage} de {totalPages}
            </span>

            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="inline-flex min-h-11 items-center gap-1 rounded-md border border-border-strong bg-surface-raised px-3 text-xs font-medium transition-colors hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-40"
            >
              Próxima
              <ChevronRight size={14} aria-hidden />
            </button>
          </div>
        </div>
      </Card>

      {/* Modal de Formulário (Criar / Editar) */}
      <ProductFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        productToEdit={editingProduct}
        onSuccess={handleModalSuccess}
      />
    </div>
  );
}
