'use client';

// ==============================================================================
// CasaFarma - Componente Cliente de Auditoria de Farmácias
// ==============================================================================

import React, { useState } from 'react';
import { DbPharmacyProfile } from '@/lib/db';
import { approvePharmacyAction, rejectPharmacyAction } from '@/app/actions/auth';
import { useRouter } from 'next/navigation';

interface Props {
  pharmacies: DbPharmacyProfile[];
}

export default function AdminApprovalList({ pharmacies: initialPharmacies }: Props) {
  const router = useRouter();
  const [pharmacies, setPharmacies] = useState(initialPharmacies);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const handleApprove = async (id: string) => {
    setLoadingId(id);
    setFeedbackMessage(null);
    try {
      const res = await approvePharmacyAction(id);
      if (res.success) {
        setPharmacies((prev) =>
          prev.map((p) => (p.id === id ? { ...p, statusVerificacao: 'APPROVED' } : p))
        );
        setFeedbackMessage({ text: res.message || 'Farmácia aprovada com sucesso!', type: 'success' });
        router.refresh();
      } else {
        setFeedbackMessage({ text: res.message || 'Erro ao aprovar.', type: 'error' });
      }
    } catch {
      setFeedbackMessage({ text: 'Erro ao processar homologação.', type: 'error' });
    } finally {
      setLoadingId(null);
    }
  };

  const handleReject = async (id: string) => {
    const reason = prompt('Informe a fundamentação legal / motivo de rejeição para a farmácia:');
    if (!reason) return;

    setLoadingId(id);
    setFeedbackMessage(null);
    try {
      const res = await rejectPharmacyAction(id, reason);
      if (res.success) {
        setPharmacies((prev) =>
          prev.map((p) => (p.id === id ? { ...p, statusVerificacao: 'REJECTED', rejectionReason: reason } : p))
        );
        setFeedbackMessage({ text: res.message || 'Farmácia rejeitada.', type: 'success' });
        router.refresh();
      } else {
        setFeedbackMessage({ text: res.message || 'Erro ao rejeitar.', type: 'error' });
      }
    } catch {
      setFeedbackMessage({ text: 'Erro ao processar indeferimento.', type: 'error' });
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="mt-6 space-y-4">
      {feedbackMessage && (
        <div
          className={`p-4 rounded-2xl text-xs font-semibold flex items-center justify-between ${
            feedbackMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
              : 'bg-red-50 text-red-900 border border-red-200'
          }`}
        >
          <span>{feedbackMessage.text}</span>
          <button
            onClick={() => setFeedbackMessage(null)}
            className="text-slate-400 hover:text-slate-700 ml-4"
          >
            ✕
          </button>
        </div>
      )}

      {pharmacies.length === 0 ? (
        <div className="text-center py-12 text-slate-500 text-xs">
          Nenhuma farmácia cadastrada no sistema.
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {pharmacies.map((pharm) => {
            const isPending = pharm.statusVerificacao === 'PENDING';
            const isApproved = pharm.statusVerificacao === 'APPROVED';
            const isRejected = pharm.statusVerificacao === 'REJECTED';

            return (
              <div key={pharm.id} className="py-6 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                <div className="space-y-1.5 flex-1">
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-slate-900 text-sm">{pharm.tradeName}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                        isApproved
                          ? 'bg-emerald-100 text-emerald-800'
                          : isPending
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {pharm.statusVerificacao}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600">
                    Razão Social: <strong>{pharm.legalName}</strong> • NIF: <span className="font-mono">{pharm.nif}</span>
                  </p>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 pt-1">
                    <span>
                      📍 {pharm.districtOrBairro}, {pharm.municipality} ({pharm.province})
                    </span>
                    <span>
                      👨‍⚕️ RT: <strong className="text-slate-800">{pharm.responsavelTecnico}</strong> (OFA: {pharm.carteiraProfissional})
                    </span>
                  </div>

                  {/* Links de Documentos */}
                  <div className="flex items-center space-x-4 pt-1 text-xs">
                    <a
                      href={pharm.alvaraComercialUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-purple-700 hover:underline inline-flex items-center"
                    >
                      📄 Alvará: <span className="font-mono ml-1">{pharm.alvaraComercialNumber}</span> ↗
                    </a>
                    <a
                      href={pharm.licencaMinsaUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-purple-700 hover:underline inline-flex items-center"
                    >
                      🏥 Licença MINSA: <span className="font-mono ml-1">{pharm.licencaMinsaNumber}</span> ↗
                    </a>
                  </div>

                  {pharm.rejectionReason && (
                    <div className="text-[11px] text-red-700 bg-red-50 p-2 rounded-lg mt-1">
                      <strong>Motivo de Rejeição:</strong> {pharm.rejectionReason}
                    </div>
                  )}
                </div>

                {/* Botões de Ação do Auditor */}
                <div className="flex items-center gap-2 self-end lg:self-center">
                  {isPending && (
                    <>
                      <button
                        onClick={() => handleApprove(pharm.id)}
                        disabled={loadingId === pharm.id}
                        className="py-2 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition disabled:opacity-50"
                      >
                        {loadingId === pharm.id ? 'A processar...' : '✓ Aprovar e Licenciar'}
                      </button>
                      <button
                        onClick={() => handleReject(pharm.id)}
                        disabled={loadingId === pharm.id}
                        className="py-2 px-3.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold border border-red-200 transition disabled:opacity-50"
                      >
                        ✕ Rejeitar
                      </button>
                    </>
                  )}

                  {isApproved && (
                    <span className="text-xs text-emerald-700 font-semibold flex items-center bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                      ✓ Operação Ativa
                    </span>
                  )}

                  {isRejected && (
                    <button
                      onClick={() => handleApprove(pharm.id)}
                      disabled={loadingId === pharm.id}
                      className="py-1.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition"
                    >
                      Reconsiderar Parecer
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

