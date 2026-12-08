'use client';

// ==============================================================================
// CasaFarma - Modal de Adição e Edição de Medicamentos no Inventário
// Em conformidade com as convenções do React 19 (Zero cascading setStates em useEffect)
// ==============================================================================

import React, { useId, useState } from 'react';
import { AlertTriangle, FileCheck2, FileText, Info } from 'lucide-react';
import { DbProduct } from '@/lib/db';
import { createProductAction, updateProductAction } from '@/app/actions/pharmacy';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Spinner } from '@/components/ui/Spinner';
import { cn } from '@/lib/utils/cn';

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
  formId: string;
}

function ProductFormInner({ productToEdit, onClose, onSuccess, formId }: FormInnerProps) {
  const isEditing = Boolean(productToEdit);

  const [name, setName] = useState(productToEdit?.name ?? '');
  const [activeIngredient, setActiveIngredient] = useState(productToEdit?.activeIngredient ?? '');
  const [dosage, setDosage] = useState(productToEdit?.dosage ?? '');
  const [presentation, setPresentation] = useState(productToEdit?.presentation ?? 'Comprimidos');
  const [price, setPrice] = useState(productToEdit ? productToEdit.price.toString() : '');
  const [stock, setStock] = useState(productToEdit ? productToEdit.stock.toString() : '25');
  const [category, setCategory] = useState(productToEdit?.category ?? 'Antimaláricos');
  const [description, setDescription] = useState(productToEdit?.description ?? '');
  const [requiresPrescription, setRequiresPrescription] = useState(
    productToEdit?.requiresPrescription ?? false
  );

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
    <form id={formId} onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <Alert tone="danger" icon={<AlertTriangle size={18} aria-hidden />}>
          {error}
        </Alert>
      )}

      {/* Nome Comercial e Princípio Ativo (DCI) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="Nome comercial do medicamento *"
          required
          placeholder="ex: Coartem, Paracetamol Farma"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Input
          label="Princípio ativo (DCI) *"
          required
          placeholder="ex: Arteméter + Lumefantrina, Paracetamol"
          value={activeIngredient}
          onChange={(e) => setActiveIngredient(e.target.value)}
        />
      </div>

      {/* Dosagem e Forma Farmacêutica */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="Dosagem *"
          required
          placeholder="ex: 500 mg, 20/120 mg, 10 mg/ml"
          value={dosage}
          onChange={(e) => setDosage(e.target.value)}
        />
        <Select
          label="Forma farmacêutica / apresentação *"
          value={presentation}
          onChange={(e) => setPresentation(e.target.value)}
        >
          {PHARMACEUTICAL_FORMS.map((form) => (
            <option key={form} value={form}>
              {form}
            </option>
          ))}
        </Select>
      </div>

      {/* Preço (Kwanzas) e Quantidade em Stock */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Input
          label="Preço em kwanzas (AOA) *"
          type="number"
          step="0.01"
          min="1"
          required
          inputMode="decimal"
          placeholder="ex: 4500.00"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          trailingSlot={<span className="text-sm font-medium text-text-muted">Kz</span>}
        />
        <Input
          label="Quantidade em stock *"
          type="number"
          min="0"
          required
          inputMode="numeric"
          placeholder="ex: 50"
          value={stock}
          onChange={(e) => setStock(e.target.value)}
          hint="Valores abaixo de 15 unidades são marcados como stock baixo."
        />
        <Select
          label="Categoria terapêutica"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {PHARMACY_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </Select>
      </div>

      {/* SELETOR CRÍTICO: Exigência de Receita Médica Obrigatória (MINSA) */}
      <div
        className={cn(
          'space-y-3 rounded-lg border-2 p-4 transition-colors',
          requiresPrescription
            ? 'border-warning/40 bg-warning-tint'
            : 'border-border bg-surface-alt'
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="flex items-center gap-1.5 text-sm font-bold text-ink">
              <FileText size={16} className="shrink-0 text-brand" aria-hidden />
              Este medicamento exige receita médica obrigatória? *
            </span>
            <p className="mt-0.5 text-xs text-text-secondary">
              Conforme a regulamentação do MINSA / ARMED sobre substâncias controladas e
              antimicrobianos.
            </p>
          </div>

          {/* Toggle Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={requiresPrescription}
            aria-label="Exige receita médica"
            onClick={() => setRequiresPrescription(!requiresPrescription)}
            className={cn(
              'relative inline-flex h-7 w-12 shrink-0 items-center rounded-sm border-2 border-transparent p-0.5 transition-colors',
              requiresPrescription ? 'bg-warning' : 'bg-border-strong'
            )}
          >
            <span
              className={cn(
                'inline-block h-5 w-5 rounded-sm bg-surface-raised transition-transform',
                requiresPrescription ? 'translate-x-5' : 'translate-x-0'
              )}
            />
          </button>
        </div>

        {/* Banner Dinâmico Informativo */}
        <div className="border-t border-border/60 pt-3 text-xs">
          {requiresPrescription ? (
            <div className="flex items-start gap-2 rounded-md border border-warning/30 bg-surface-raised/60 p-2.5 text-warning">
              <FileCheck2 size={16} className="mt-0.5 shrink-0" aria-hidden />
              <div>
                <strong className="block text-xs">
                  Medicamento sujeito a receita médica (MSRM):
                </strong>
                <span className="text-xs text-warning">
                  O checkout do cliente exigirá obrigatoriamente o upload da receita médica
                  legível, e o farmacêutico RT precisará carimbá-la digitalmente antes da
                  expedição.
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2 rounded-md border border-brand/30 bg-surface-raised/60 p-2.5 text-brand">
              <Info size={16} className="mt-0.5 shrink-0" aria-hidden />
              <div>
                <strong className="block text-xs">
                  Medicamento não sujeito a receita médica (MNSRM / OTC):
                </strong>
                <span className="text-xs text-brand">
                  Produto de venda livre. Pode ser adquirido diretamente pelo utente sem retenção
                  de prescrição médica.
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Descrição e Posologia */}
      <Textarea
        label="Bula simplificada / posologia e contraindicações"
        rows={3}
        placeholder="Indicações terapêuticas principais, posologia recomendada e advertências…"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />

      {/* Rodapé do formulário dentro do próprio form para submissão nativa */}
      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="secondary" onClick={onClose} disabled={loading}>
          Cancelar
        </Button>
        <Button type="submit" disabled={loading} className="gap-2">
          {loading && <Spinner size={16} />}
          {loading
            ? 'A gravar medicamento…'
            : isEditing
              ? 'Guardar alterações'
              : 'Adicionar ao catálogo'}
        </Button>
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
  const formId = useId();
  if (!isOpen) return null;

  const isEditing = Boolean(productToEdit);

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      size="lg"
      title={
        isEditing ? 'Editar medicamento no catálogo' : 'Cadastrar novo medicamento no inventário'
      }
      description="Gestão de stock para farmácias homologadas pelo MINSA."
    >
      {/* Conteúdo com re-montagem limpa usando a chave do produto */}
      <ProductFormInner
        key={productToEdit?.id ?? 'new-product-form'}
        productToEdit={productToEdit}
        onClose={onClose}
        onSuccess={onSuccess}
        formId={formId}
      />
    </Modal>
  );
}
