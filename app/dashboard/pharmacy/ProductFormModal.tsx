'use client';

// ==============================================================================
// CasaFarma - Modal de Adição e Edição de Medicamentos no Inventário
// Em conformidade com as convenções do React 19 (Zero cascading setStates em useEffect)
// ==============================================================================

import React, { useState } from 'react';
import { DbProduct } from '@/lib/db';
import { createProductAction, updateProductAction } from '@/app/actions/pharmacy';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  productToEdit: DbProduct | null;
  onSuccess: (message: string) => void;
}

const PHARMACY_CATEGORIES = [
  'Antimaláricos',
  'Antibióticos',
  'Analgésicos e Anti-inflamatórios',
  'Aparelho Respiratório',
  'Aparelho Digestivo',
  'Cardiovascular e Hipertensão',
  'Suplementos e Vitaminas',
  'Saúde Infantil e Pediátricos',
  'Dermocosmética e Higiene',
  'Primeiros Socorros e Curativos',
];

const PHARMACEUTICAL_FORMS = [
  'Comprimidos',
  'Comprimidos efervescentes',
  'Comprimidos revestidos',
  'Cápsulas',
  'Xarope',
  'Suspensão oral',
  'Gotas',
  'Pomada / Gel',
  'Injetável',
  'Spray nasal',
];

interface FormInnerProps {
  productToEdit: DbProduct | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

function ProductFormInner({ productToEdit, onClose, onSuccess }: FormInnerProps) {
  const isEditing = Boolean(productToEdit);

  const [name, setName] = useState(productToEdit?.name ?? '');
  const [activeIngredient, setActiveIngredient] = useState(productToEdit?.activeIngredient ?? '');
  const [dosage, setDosage] = useState(productToEdit?.dosage ?? '');
  const [presentation, setPresentation] = useState(productToEdit?.presentation ?? 'Comprimidos');
  const [price, setPrice] = useState(productToEdit ? productToEdit.price.toString() : '');
  const [stock, setStock] = useState(productToEdit ? productToEdit.stock.toString() : '25');
  const [category, setCategory] = useState(productToEdit?.category ?? 'Antimaláricos');
  const [description, setDescription] = useState(productToEdit?.description ?? '');
  const [requiresPrescription, setRequiresPrescription] = useState(productToEdit?.requiresPrescription ?? false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append('name', name);
    formData.append('activeIngredient', activeIngredient);
    formData.append('dosage', dosage);
    formData.append('presentation', presentation);
    formData.append('price', price);
    formData.append('stock', stock);
    formData.append('category', category);
    formData.append('description', description);
    formData.append('requiresPrescription', requiresPrescription ? 'true' : 'false');

    try {
      let res;
      if (isEditing && productToEdit) {
        res = await updateProductAction(productToEdit.id, formData);
      } else {
        res = await createProductAction(formData);
      }

      if (!res.success) {
        setError(res.message || 'Falha ao guardar medicamento.');
        setLoading(false);
        return;
      }

      onSuccess(res.message || 'Operação concluída com sucesso!');
      onClose();
    } catch {
      setError('Erro de comunicação com o servidor.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto flex-1">
      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold">
          ⚠️ {error}
        </div>
      )}

      {/* Nome Comercial e Princípio Ativo (DCI) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            Nome Comercial do Medicamento *
          </label>
          <input
            type="text"
            required
            placeholder="ex: Coartem, Paracetamol Farma"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-xs focus:ring-2 focus:ring-emerald-500 focus:bg-white outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            Princípio Ativo (DCI) *
          </label>
          <input
            type="text"
            required
            placeholder="ex: Arteméter + Lumefantrina, Paracetamol"
            value={activeIngredient}
            onChange={(e) => setActiveIngredient(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-xs focus:ring-2 focus:ring-emerald-500 focus:bg-white outline-none"
          />
        </div>
      </div>

      {/* Dosagem e Forma Farmacêutica */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            Dosagem *
          </label>
          <input
            type="text"
            required
            placeholder="ex: 500 mg, 20/120 mg, 10 mg/ml"
            value={dosage}
            onChange={(e) => setDosage(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-xs focus:ring-2 focus:ring-emerald-500 focus:bg-white outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            Forma Farmacêutica / Apresentação *
          </label>
          <select
            value={presentation}
            onChange={(e) => setPresentation(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
          >
            {PHARMACEUTICAL_FORMS.map((form) => (
              <option key={form} value={form}>
                {form}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Preço (Kwanzas) e Quantidade em Stock */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            Preço em Kwanzas (AOA) *
          </label>
          <div className="relative">
            <input
              type="number"
              step="0.01"
              min="1"
              required
              placeholder="ex: 4500.00"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full pl-3.5 pr-12 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-xs font-bold focus:ring-2 focus:ring-emerald-500 focus:bg-white outline-none"
            />
            <span className="absolute right-3 top-2.5 text-xs text-slate-500 font-bold">
              Kz
            </span>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            Quantidade em Stock *
          </label>
          <input
            type="number"
            min="0"
            required
            placeholder="ex: 50"
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-xs font-bold focus:ring-2 focus:ring-emerald-500 focus:bg-white outline-none"
          />
          <span className="text-[10px] text-slate-500 block mt-0.5">
            Valores &lt; 15 unidades são marcados como estoque baixo.
          </span>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            Categoria Terapêutica
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
          >
            {PHARMACY_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* SELETOR CRÍTICO: Exigência de Receita Médica Obrigatória (MINSA) */}
      <div className="p-4 rounded-2xl border-2 transition-all bg-slate-50 border-slate-200">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-black text-slate-900 block flex items-center gap-1.5">
              <span>⚖️</span>
              <span>Este medicamento exige Receita Médica obrigatória? *</span>
            </span>
            <p className="text-[11px] text-slate-600 mt-0.5">
              Conforme a regulamentação do MINSA / ARMED sobre substâncias controladas e antimicrobianos.
            </p>
          </div>

          {/* Toggle Switch */}
          <button
            type="button"
            onClick={() => setRequiresPrescription(!requiresPrescription)}
            className={`relative inline-flex h-6 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${requiresPrescription ? 'bg-amber-600' : 'bg-slate-300'
              }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${requiresPrescription ? 'translate-x-6' : 'translate-x-0'
                }`}
            />
          </button>
        </div>

        {/* Banner Dinâmico Informativo */}
        <div className="mt-3 pt-3 border-t border-slate-200 text-xs">
          {requiresPrescription ? (
            <div className="flex items-start space-x-2 text-amber-900 bg-amber-50 p-2.5 rounded-xl border border-amber-200">
              <span className="text-sm">🔒</span>
              <div>
                <strong className="block text-[11px]">Medicamento Sujeito a Receita Médica (MSRM):</strong>
                <span className="text-[11px] text-amber-800">
                  O checkout do cliente exigirá obrigatoriamente o upload da receita médica legível, e o farmacêutico RT precisará carimbá-la digitalmente antes da expedição.
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-start space-x-2 text-emerald-900 bg-emerald-50 p-2.5 rounded-xl border border-emerald-200">
              <span className="text-sm">✓</span>
              <div>
                <strong className="block text-[11px]">Medicamento Não Sujeito a Receita Médica (MNSRM / OTC):</strong>
                <span className="text-[11px] text-emerald-800">
                  Produto de venda livre. Pode ser adquirido diretamente pelo utente sem retenção de prescrição médica.
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Descrição e Posologia */}
      <div>
        <label className="block text-xs font-bold text-slate-800 mb-1">
          Bula Simplificada / Posologia e Contraindicações
        </label>
        <textarea
          rows={2}
          placeholder="Indicações terapêuticas principais, posologia recomendada e advertências..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-xs focus:ring-2 focus:ring-emerald-500 focus:bg-white outline-none leading-relaxed"
        />
      </div>

      {/* Ações */}
      <div className="pt-4 border-t border-slate-200 flex items-center justify-end space-x-3">
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className="py-2.5 px-4 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 border border-slate-200 hover:bg-slate-50 transition"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={loading}
          className="py-2.5 px-5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md transition disabled:bg-emerald-400"
        >
          {loading ? 'A gravar medicamento...' : isEditing ? 'Guardar Alterações' : 'Adicionar ao Catálogo'}
        </button>
      </div>
    </form>
  );
}

export default function ProductFormModal({
  isOpen,
  onClose,
  productToEdit,
  onSuccess,
}: Props) {
  if (!isOpen) return null;

  const isEditing = Boolean(productToEdit);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white w-full max-w-2xl max-h-[92vh] rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-slate-200">

        {/* Header do Modal */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <span className="w-8 h-8 rounded-xl bg-emerald-600 flex items-center justify-center text-sm font-bold shadow">
              💊
            </span>
            <div>
              <h2 className="text-sm font-bold text-white tracking-tight">
                {isEditing ? 'Editar Medicamento no Catálogo' : 'Cadastrar Novo Medicamento no Inventário'}
              </h2>
              <p className="text-xs text-slate-400">
                Gestão de estoque para farmácias homologadas pelo MINSA
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center text-sm font-bold transition"
          >
            ✕
          </button>
        </div>

        {/* Conteúdo com re-montagem limpa usando a chave do produto */}
        <ProductFormInner
          key={productToEdit?.id ?? 'new-product-form'}
          productToEdit={productToEdit}
          onClose={onClose}
          onSuccess={onSuccess}
        />

      </div>
    </div>
  );
}
