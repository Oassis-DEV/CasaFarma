'use client';

// ==============================================================================
// CasaFarma - Modal de Rejeição Fundamentada de Farmácias
// ==============================================================================

import React, { useState } from 'react';
import { DbPharmacyProfile } from '@/lib/db';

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
        
        {/* Header de Alerta */}
        <div className="bg-red-700 text-white p-6">
          <div className="flex items-center space-x-3">
            <span className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center text-lg font-bold">
              ⚠️
            </span>
            <div>
              <h2 className="text-base font-extrabold tracking-tight">
                Indeferimento Regulamentar de Farmácia
              </h2>
              <p className="text-xs text-red-100 mt-0.5">
                {pharmacy.tradeName} • NIF: {pharmacy.nif}
              </p>
            </div>
          </div>
        </div>

        {/* Formulário de Fundamentação */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Motivo Formal do Indeferimento (Obrigatório) *
            </label>
            <p className="text-[11px] text-slate-500 mb-2">
              Esta fundamentação será imediatamente exibida no portal do requerente e remetida para o seu e-mail institucional.
            </p>
            <textarea
              required
              rows={4}
              placeholder="Descreva pormenorizadamente a não conformidade encontrada nos documentos..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:ring-2 focus:ring-red-500 focus:bg-white outline-none leading-relaxed"
            />
          </div>

          {/* Modelos de Motivos Frequentes (Presets) */}
          <div>
            <span className="text-[11px] font-bold text-slate-600 block mb-1.5">
              💡 Modelos Rápidos de Parecer Sanitário:
            </span>
            <div className="flex flex-col gap-1.5 max-h-36 overflow-y-auto pr-1">
              {REGULATORY_REASON_PRESETS.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleApplyPreset(preset)}
                  className="text-left text-[11px] p-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 transition leading-snug"
                >
                  + {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Ações */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="py-2.5 px-4 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 border border-slate-200 hover:bg-slate-50 transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="py-2.5 px-5 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white shadow-md transition disabled:bg-red-400"
            >
              {isSubmitting ? 'A emitir parecer...' : 'Confirmar Rejeição da Farmácia'}
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}

