'use client';

// ==============================================================================
// CasaFarma - Gestão de Inventário e Catálogo de Medicamentos (CRUD + Paginação)
// ==============================================================================

import React, { useState } from 'react';
import { DbProduct } from '@/lib/db';
import { deleteProductAction } from '@/app/actions/pharmacy';
import ProductFormModal from './ProductFormModal';
import { useRouter } from 'next/navigation';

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
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Cálculos rápidos de inventário
  const totalItems = products.length;
  const lowStockCount = products.filter((p) => p.stock < 15).length;
  const prescriptionCount = products.filter((p) => p.requiresPrescription).length;
  const totalStockValue = products.reduce((acc, p) => acc + p.price * p.stock, 0);

  // Filtragem dos produtos
  const filteredProducts = products.filter((p) => {
    // Filtro por estoque baixo (< 15 unidades)
    if (filterLowStock && p.stock >= 15) return false;

    // Filtro por exigência de receita médica
    if (filterPrescription && !p.requiresPrescription) return false;

    // Busca textual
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

  const handleOpenAdd = () => {
    setEditingProduct(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (product: DbProduct) => {
    setEditingProduct(product);
    setIsModalOpen(true);
  };

  const handleDelete = async (productId: string, productName: string) => {
    if (!confirm(`Tem a certeza de que deseja remover o medicamento "${productName}" do inventário?`)) {
      return;
    }

    setLoadingDeleteId(productId);
    setFeedback(null);
    try {
      const res = await deleteProductAction(productId);
      if (res.success) {
        setProducts((prev) => prev.filter((p) => p.id !== productId));
        setFeedback({ text: res.message || 'Medicamento removido com sucesso.', type: 'success' });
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
        <div
          className={`p-4 rounded-2xl text-xs font-semibold flex items-center justify-between shadow-sm animate-fadeIn ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
              : 'bg-red-50 text-red-900 border border-red-200'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-slate-700 ml-4 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* KPI Strip do Inventário */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">
            Medicamentos em Catálogo
          </span>
          <div className="text-2xl font-black text-slate-900 mt-1">{totalItems} itens</div>
          <span className="text-[11px] text-slate-500 mt-0.5 block">Gerenciados pela farmácia</span>
        </div>

        <div
          onClick={() => { setFilterLowStock(!filterLowStock); setCurrentPage(1); }}
          className={`p-5 rounded-2xl border shadow-sm cursor-pointer transition ${
            filterLowStock
              ? 'bg-red-50 border-red-300 ring-2 ring-red-400'
              : 'bg-white border-slate-200 hover:border-red-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-red-700 font-bold uppercase tracking-wider">
              Estoque Baixo (&lt; 15 un.)
            </span>
            <span className="text-xs font-bold text-red-600">
              {filterLowStock ? 'Filtrado ✓' : 'Filtrar'}
            </span>
          </div>
          <div className="text-2xl font-black text-red-600 mt-1">{lowStockCount}</div>
          <span className="text-[11px] text-red-700 font-medium mt-0.5 block">
            Itens com risco de rutura de estoque
          </span>
        </div>

        <div
          onClick={() => { setFilterPrescription(!filterPrescription); setCurrentPage(1); }}
          className={`p-5 rounded-2xl border shadow-sm cursor-pointer transition ${
            filterPrescription
              ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-400'
              : 'bg-white border-slate-200 hover:border-amber-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-amber-800 font-bold uppercase tracking-wider">
              Exigem Receita (MSRM)
            </span>
            <span className="text-xs font-bold text-amber-700">
              {filterPrescription ? 'Filtrado ✓' : 'Filtrar'}
            </span>
          </div>
          <div className="text-2xl font-black text-amber-700 mt-1">{prescriptionCount}</div>
          <span className="text-[11px] text-amber-800 font-medium mt-0.5 block">
            Substâncias sob controle do MINSA
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">
            Valor Estimado do Estoque
          </span>
          <div className="text-2xl font-black text-emerald-700 mt-1">
            {totalStockValue.toLocaleString('pt-AO', { minimumFractionDigits: 2 })} Kz
          </div>
          <span className="text-[11px] text-slate-500 mt-0.5 block">Preço de venda ao público</span>
        </div>
      </div>

      {/* Barra de Ações, Busca e Filtros */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div>
            <h3 className="text-base font-black text-slate-900 tracking-tight">
              Catálogo de Medicamentos da Farmácia
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Cada produto é auditado para dispensação sanitária em conformidade com as regras do MINSA.
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenAdd}
            className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition flex items-center space-x-1.5 shrink-0"
          >
            <span>+</span>
            <span>Adicionar Novo Medicamento</span>
          </button>
        </div>

        {/* Linha de Busca e Filtros Ativos */}
        <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
          <div className="relative flex-1 w-full">
            <input
              type="text"
              placeholder="Pesquisar por nome comercial, princípio ativo (DCI) ou categoria..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
              className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:bg-white outline-none"
            />
            <span className="absolute left-3 top-3 text-slate-400 text-xs">🔍</span>
          </div>

          <div className="flex items-center gap-2 self-stretch sm:self-center">
            <button
              type="button"
              onClick={() => { setFilterLowStock(!filterLowStock); setCurrentPage(1); }}
              className={`px-3 py-2 rounded-xl text-xs font-semibold transition border ${
                filterLowStock
                  ? 'bg-red-600 text-white border-red-600 shadow-sm'
                  : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              ⚠️ Estoque Baixo ({lowStockCount})
            </button>

            <button
              type="button"
              onClick={() => { setFilterPrescription(!filterPrescription); setCurrentPage(1); }}
              className={`px-3 py-2 rounded-xl text-xs font-semibold transition border ${
                filterPrescription
                  ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                  : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              🔒 Exige Receita ({prescriptionCount})
            </button>

            {(searchTerm || filterLowStock || filterPrescription) && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setFilterLowStock(false);
                  setFilterPrescription(false);
                  setCurrentPage(1);
                }}
                className="px-2.5 py-2 rounded-xl text-xs text-slate-500 hover:text-slate-800 transition"
              >
                Limpar
              </button>
            )}
          </div>
        </div>

        {/* Tabela de Produtos */}
        <div className="overflow-x-auto pt-2">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Medicamento / Apresentação</th>
                <th className="py-3 px-4">Princípio Ativo (DCI)</th>
                <th className="py-3 px-4">Preço (AOA)</th>
                <th className="py-3 px-4">Estoque</th>
                <th className="py-3 px-4">Classificação MINSA</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {paginatedProducts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500 text-xs">
                    Nenhum medicamento encontrado para os critérios pesquisados.
                  </td>
                </tr>
              ) : (
                paginatedProducts.map((p) => {
                  const isLow = p.stock < 15;
                  const isCritical = p.stock <= 5;

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition">
                      
                      {/* Nome Comercial e Apresentação */}
                      <td className="py-4 px-4">
                        <div className="font-bold text-slate-900 text-sm">{p.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {p.presentation} • <span className="font-semibold text-slate-700">{p.dosage}</span>
                        </div>
                        <span className="text-[10px] text-slate-400 font-medium block mt-0.5">
                          {p.category}
                        </span>
                      </td>

                      {/* Princípio Ativo (DCI) */}
                      <td className="py-4 px-4">
                        <div className="font-mono text-slate-800 font-medium bg-slate-50 px-2 py-1 rounded border border-slate-200 inline-block">
                          {p.activeIngredient}
                        </div>
                      </td>

                      {/* Preço em Kwanzas */}
                      <td className="py-4 px-4 font-black text-slate-900 text-sm whitespace-nowrap">
                        {p.price.toLocaleString('pt-AO', { minimumFractionDigits: 2 })} Kz
                      </td>

                      {/* Quantidade em Stock */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="flex items-center space-x-2">
                          <span className={`font-black text-sm ${isCritical ? 'text-red-700' : isLow ? 'text-amber-700' : 'text-slate-800'}`}>
                            {p.stock} un.
                          </span>
                          {isLow && (
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              isCritical ? 'bg-red-100 text-red-800 border border-red-200' : 'bg-amber-100 text-amber-800 border border-amber-200'
                            }`}>
                              {isCritical ? 'Crítico' : 'Baixo'}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Classificação Regulatória MINSA */}
                      <td className="py-4 px-4">
                        {p.requiresPrescription ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300">
                            <span>🔒</span>
                            <span>Receita Obrigatória (MSRM)</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-300">
                            <span>✓</span>
                            <span>Venda Livre (OTC)</span>
                          </span>
                        )}
                      </td>

                      {/* Ações */}
                      <td className="py-4 px-4 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(p)}
                          className="py-1.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs transition"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id, p.name)}
                          disabled={loadingDeleteId === p.id}
                          className="py-1.5 px-3 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-semibold text-xs border border-red-200 transition disabled:opacity-50"
                        >
                          {loadingDeleteId === p.id ? '...' : 'Eliminar'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Paginação */}
        <div className="flex flex-col sm:flex-row items-center justify-between pt-4 border-t border-slate-200 gap-3 text-xs text-slate-600">
          <div>
            A mostrar <strong>{paginatedProducts.length}</strong> de <strong>{filteredProducts.length}</strong> medicamentos
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              disabled={currentPage === 1}
              className="py-1.5 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-medium transition"
            >
              &larr; Anterior
            </button>

            <span className="px-3 py-1 font-mono font-bold text-slate-900">
              Página {currentPage} de {totalPages}
            </span>

            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="py-1.5 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-medium transition"
            >
              Próxima &rarr;
            </button>
          </div>
        </div>

      </div>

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

