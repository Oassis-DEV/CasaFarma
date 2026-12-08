'use client';

// ==============================================================================
// CasaFarma - Modal de Rejeição Fundamentada de Farmácias
// ==============================================================================

import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { DbPharmacyProfile } from '@/lib/db';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Textarea } from '@/components/ui/Textarea';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  pharmacy: DbPharmacyProfile | null;
  onConfirmReject: (id: string, reason: string) => Promise<void>;
}

const REGULATORY_REASON_PRESETS = [
  'Licença de Funcionamento Sanitário do MINSA com prazo expirado ou sem renovação da ARMED.',
  'Número de inscrição na Ordem dos Farmacêuticos de Angola (OFA) não localizado ou divergente.',
  'Cópia do Alvará Comercial ilegível, com corte de bordas ou sem carimbo oficial do MINCO.',
  'Divergência entre o NIF societário cadastrado e os dados da certidão jurídica apresentada.',
  'Endereço físico indicado não coincide com a jurisdição do Alvará Comercial apresentado.',
];

export default function RejectionModal({
  isOpen,
  onClose,
  pharmacy,
  onConfirmReject,
}: Props) {
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !pharmacy) return null;

  const handleApplyPreset = (preset: string) => {
    setReason((prev) => (prev ? `${prev} ${preset}` : preset));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('É obrigatório descrever a fundamentação regulatória para o indeferimento.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await onConfirmReject(pharmacy.id, reason.trim());
      setReason('');
      onClose();
    } catch {
      setError('Erro ao registar o indeferimento da farmácia.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Indeferimento regulamentar de farmácia"
      description={`${pharmacy.tradeName} • NIF: ${pharmacy.nif}`}
      tone="danger"
      size="lg"
      busy={isSubmitting}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button
            variant="danger"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="gap-2"
          >
            {isSubmitting ? 'A emitir parecer…' : 'Confirmar rejeição da farmácia'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && <Alert tone="danger">{error}</Alert>}

        <Textarea
          label="Motivo formal do indeferimento (obrigatório)"
          hint="Esta fundamentação será imediatamente exibida no portal do requerente e remetida para o seu e-mail institucional."
          required
          rows={4}
          placeholder="Descreva pormenorizadamente a não conformidade encontrada nos documentos…"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />

        {/* Modelos de Motivos Frequentes (Presets) */}
        <div>
          <span className="mb-1.5 block text-sm font-medium text-text-secondary">
            Modelos rápidos de parecer sanitário
          </span>
          <div className="flex max-h-40 flex-col gap-1.5 overflow-y-auto pr-1">
            {REGULATORY_REASON_PRESETS.map((preset, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleApplyPreset(preset)}
                className="flex min-h-11 items-start gap-1.5 rounded-md border border-border bg-surface-alt p-2 text-left text-xs leading-snug text-text-secondary transition-colors hover:border-border-strong hover:text-ink"
              >
                <Plus size={14} className="mt-0.5 shrink-0 text-brand" aria-hidden />
                <span>{preset}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Botão de submissão acessível por teclado dentro do formulário */}
        <button type="submit" className="sr-only">
          Confirmar rejeição da farmácia
        </button>
      </form>
    </Modal>
  );
}
