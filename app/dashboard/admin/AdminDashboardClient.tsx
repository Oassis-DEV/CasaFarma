'use client';

// ==============================================================================
// CasaFarma - Painel Interativo de Moderação e Auditoria de Farmácias
// ==============================================================================

import React, { useState } from 'react';
import { DbPharmacyProfile } from '@/lib/db';
import { approvePharmacyAction, rejectPharmacyAction } from '@/app/actions/auth';
import DocumentViewerModal from './DocumentViewerModal';
import RejectionModal from './RejectionModal';
import { ANGOLA_PROVINCES } from '@/lib/auth/constants';

interface Props {
  initialPharmacies: DbPharmacyProfile[];
  totalUsers: number;
  totalProducts: number;
  adminName: string;
}

type FilterTab = 'PENDING' | 'ALL' | 'APPROVED' | 'REJECTED';

export default function AdminDashboardClient({
  initialPharmacies,
  totalUsers,
  totalProducts,
  adminName,
}: Props) {
  const [pharmacies, setPharmacies] = useState<DbPharmacyProfile[]>(initialPharmacies);
  const [activeTab, setActiveTab] = useState<FilterTab>('PENDING');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedProvince, setSelectedProvince] = useState<string>('ALL');

  // Controle do Modal de Documentos
  const [viewingPharmacy, setViewingPharmacy] = useState<DbPharmacyProfile | null>(null);
  const [isViewerOpen, setIsViewerOpen] = useState(false);

  // Controle do Modal de Rejeição
  const [rejectingPharmacy, setRejectingPharmacy] = useState<DbPharmacyProfile | null>(null);
  const [isRejectOpen, setIsRejectOpen] = useState(false);

  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Cálculos de KPIs em tempo real
  const pendingCount = pharmacies.filter((p) => p.statusVerificacao === 'PENDING').length;
  const approvedCount = pharmacies.filter((p) => p.statusVerificacao === 'APPROVED').length;
  const rejectedCount = pharmacies.filter((p) => p.statusVerificacao === 'REJECTED' || p.statusVerificacao === 'SUSPENDED').length;

  // Filtragem da Lista
  const filteredPharmacies = pharmacies.filter((p) => {
    // Filtro por Tab
    if (activeTab === 'PENDING' && p.statusVerificacao !== 'PENDING') return false;
    if (activeTab === 'APPROVED' && p.statusVerificacao !== 'APPROVED') return false;
    if (activeTab === 'REJECTED' && p.statusVerificacao !== 'REJECTED' && p.statusVerificacao !== 'SUSPENDED') return false;

    // Filtro por Província
    if (selectedProvince !== 'ALL' && p.province !== selectedProvince) return false;

    // Busca textual
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const matchName = p.tradeName.toLowerCase().includes(q);
      const matchLegal = p.legalName.toLowerCase().includes(q);
      const matchNif = p.nif.toLowerCase().includes(q);
      const matchRt = p.responsavelTecnico.toLowerCase().includes(q);
      const matchMunicipality = p.municipality.toLowerCase().includes(q);
      return matchName || matchLegal || matchNif || matchRt || matchMunicipality;
    }

    return true;
  });

  // Ação de Aprovação
  const handleApprove = async (id: string) => {
    setLoadingId(id);
    setFeedback(null);
    try {
      const res = await approvePharmacyAction(id);
      if (res.success) {
        setPharmacies((prev) =>
          prev.map((p) =>
            p.id === id
              ? {
                  ...p,
                  statusVerificacao: 'APPROVED',
                  verifiedAt: new Date(),
                  rejectionReason: undefined,
                }
              : p
          )
        );
        setFeedback({ text: res.message || 'Farmácia aprovada com sucesso.', type: 'success' });
      } else {
        setFeedback({ text: res.message || 'Erro ao homologar farmácia.', type: 'error' });
      }
    } catch {
      setFeedback({ text: 'Falha na comunicação ao aprovar farmácia.', type: 'error' });
    } finally {
      setLoadingId(null);
    }
  };

  // Ação de Rejeição
  const handleConfirmReject = async (id: string, reason: string) => {
    setLoadingId(id);
    setFeedback(null);
    try {
      const res = await rejectPharmacyAction(id, reason);
      if (res.success) {
        setPharmacies((prev) =>
          prev.map((p) =>
            p.id === id
              ? {
                  ...p,
                  statusVerificacao: 'REJECTED',
                  rejectionReason: reason,
                  verifiedAt: new Date(),
                }
              : p
          )
        );
        setFeedback({ text: res.message || 'Farmácia indeferida com sucesso.', type: 'success' });
      } else {
        setFeedback({ text: res.message || 'Erro ao rejeitar farmácia.', type: 'error' });
      }
    } catch {
      setFeedback({ text: 'Falha na comunicação ao rejeitar farmácia.', type: 'error' });
    } finally {
      setLoadingId(null);
    }
  };

  const openDocumentViewer = (pharm: DbPharmacyProfile) => {
    setViewingPharmacy(pharm);
    setIsViewerOpen(true);
  };

  const openRejectModal = (pharm: DbPharmacyProfile) => {
    setRejectingPharmacy(pharm);
    setIsRejectOpen(true);
  };

  return (
    <div className="space-y-8">
      
      {/* Notificação Toast */}
      {feedback && (
        <div
          className={`p-4 rounded-2xl text-xs font-semibold flex items-center justify-between shadow-sm animate-fadeIn ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
              : 'bg-red-50 text-red-900 border border-red-200'
          }`}
        >
          <div className="flex items-center space-x-2">
            <span>{feedback.type === 'success' ? '✓' : '⚠️'}</span>
            <span>{feedback.text}</span>
          </div>
          <button
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-slate-700 ml-4 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* 4. Métricas Rápidas (KPI Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Card 1: Farmácias Ativas */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Farmácias Ativas
            </span>
            <span className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center text-sm font-bold">
              🏥
            </span>
          </div>
          <div className="text-3xl font-black text-slate-900 mt-2">
            {approvedCount}
          </div>
          <div className="mt-2 flex items-center text-xs text-emerald-700 font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 mr-1.5 animate-pulse"></span>
            Licenciadas e autorizadas
          </div>
        </div>

        {/* Card 2: Pendentes de Validação (Destaque Regulatório) */}
        <div className="bg-white p-6 rounded-3xl border border-amber-200 shadow-sm relative overflow-hidden bg-gradient-to-br from-white to-amber-50/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-900">
              Pendentes de Validação
            </span>
            <span className="w-8 h-8 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center text-sm font-bold">
              ⏳
            </span>
          </div>
          <div className="text-3xl font-black text-amber-600 mt-2">
            {pendingCount}
          </div>
          <div className="mt-2 text-xs text-amber-800 font-medium">
            {pendingCount > 0 ? (
              <span className="inline-flex items-center text-amber-900 font-bold">
                ⚠️ Ação imediata necessária do auditor
              </span>
            ) : (
              'Nenhuma pendência na fila'
            )}
          </div>
        </div>

        {/* Card 3: Utilizadores Registados */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Total de Utilizadores
            </span>
            <span className="w-8 h-8 rounded-xl bg-purple-100 text-purple-900 flex items-center justify-center text-sm font-bold">
              👥
            </span>
          </div>
          <div className="text-3xl font-black text-slate-900 mt-2">
            {totalUsers}
          </div>
          <div className="mt-2 text-xs text-slate-500 font-medium">
            Utentes, Farmácias e Fiscais
          </div>
        </div>

        {/* Card 4: Total de Medicamentos Listados */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Medicamentos no Catálogo
            </span>
            <span className="w-8 h-8 rounded-xl bg-blue-100 text-blue-900 flex items-center justify-center text-sm font-bold">
              💊
            </span>
          </div>
          <div className="text-3xl font-black text-slate-900 mt-2">
            {totalProducts}
          </div>
          <div className="mt-2 text-xs text-slate-500 font-medium">
            Itens controlados e OTC
          </div>
        </div>

      </div>

      {/* Seção Principal de Moderação */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        
        {/* Barra de Filtros e Busca */}
        <div className="p-6 border-b border-slate-200 space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900 tracking-tight">
                Fila de Homologação Regulatória de Farmácias
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Auditoria de conformidade de Alvarás Comerciais e Licenças Sanitárias expedidas pelo MINSA/ARMED.
              </p>
            </div>

            <span className="text-xs text-slate-500">
              Auditor em sessão: <strong className="text-slate-800">{adminName}</strong>
            </span>
          </div>

          {/* Abas e Controles de Pesquisa */}
          <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-3 pt-2">
            
            {/* Abas de Status */}
            <div className="flex bg-slate-100 p-1 rounded-2xl border border-slate-200 text-xs font-semibold overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveTab('PENDING')}
                className={`px-3.5 py-2 rounded-xl transition flex items-center space-x-1.5 whitespace-nowrap ${
                  activeTab === 'PENDING'
                    ? 'bg-amber-600 text-white shadow-sm font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>Pendentes</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                  activeTab === 'PENDING' ? 'bg-amber-700 text-white' : 'bg-slate-200 text-slate-700'
                }`}>
                  {pendingCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('ALL')}
                className={`px-3.5 py-2 rounded-xl transition flex items-center space-x-1.5 whitespace-nowrap ${
                  activeTab === 'ALL'
                    ? 'bg-slate-900 text-white shadow-sm font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>Todas</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                  activeTab === 'ALL' ? 'bg-slate-800 text-white' : 'bg-slate-200 text-slate-700'
                }`}>
                  {pharmacies.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('APPROVED')}
                className={`px-3.5 py-2 rounded-xl transition flex items-center space-x-1.5 whitespace-nowrap ${
                  activeTab === 'APPROVED'
                    ? 'bg-emerald-600 text-white shadow-sm font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>Aprovadas</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                  activeTab === 'APPROVED' ? 'bg-emerald-700 text-white' : 'bg-slate-200 text-slate-700'
                }`}>
                  {approvedCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('REJECTED')}
                className={`px-3.5 py-2 rounded-xl transition flex items-center space-x-1.5 whitespace-nowrap ${
                  activeTab === 'REJECTED'
                    ? 'bg-red-600 text-white shadow-sm font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>Rejeitadas</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                  activeTab === 'REJECTED' ? 'bg-red-700 text-white' : 'bg-slate-200 text-slate-700'
                }`}>
                  {rejectedCount}
                </span>
              </button>
            </div>

            {/* Inputs de Pesquisa e Filtro de Província */}
            <div className="flex flex-col sm:flex-row items-center gap-2">
              <div className="relative w-full sm:w-64">
                <input
                  type="text"
                  placeholder="Buscar farmácia, NIF, RT..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:ring-2 focus:ring-purple-500 focus:bg-white outline-none"
                />
                <span className="absolute left-3 top-2.5 text-slate-400 text-xs">🔍</span>
              </div>

              <select
                value={selectedProvince}
                onChange={(e) => setSelectedProvince(e.target.value)}
                className="w-full sm:w-44 px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:ring-2 focus:ring-purple-500 outline-none"
              >
                <option value="ALL">Todas as Províncias</option>
                {ANGOLA_PROVINCES.map((prov) => (
                  <option key={prov} value={prov}>
                    {prov}
                  </option>
                ))}
              </select>
            </div>

          </div>
        </div>

        {/* 1. Tabela de Listagem de Farmácias */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50/80 text-slate-600 font-bold uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-6">Farmácia & NIF</th>
                <th className="py-3.5 px-4">Localização em Angola</th>
                <th className="py-3.5 px-4">Responsável Técnico (OFA)</th>
                <th className="py-3.5 px-4">Documentação Sanitária</th>
                <th className="py-3.5 px-4">Data Registo</th>
                <th className="py-3.5 px-4">Estado</th>
                <th className="py-3.5 px-6 text-right">Ações de Moderação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredPharmacies.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500 text-xs">
                    Nenhuma farmácia encontrada para os critérios selecionados.
                  </td>
                </tr>
              ) : (
                filteredPharmacies.map((pharm) => {
                  const isPending = pharm.statusVerificacao === 'PENDING';
                  const isApproved = pharm.statusVerificacao === 'APPROVED';
                  const isRejected = pharm.statusVerificacao === 'REJECTED';

                  return (
                    <tr
                      key={pharm.id}
                      className={`hover:bg-slate-50/80 transition ${
                        isPending ? 'bg-amber-50/20' : ''
                      }`}
                    >
                      {/* Farmácia & NIF */}
                      <td className="py-4 px-6">
                        <div className="font-bold text-slate-900 text-sm">{pharm.tradeName}</div>
                        <div className="text-[11px] text-slate-500">{pharm.legalName}</div>
                        <div className="text-[11px] font-mono font-bold text-slate-700 mt-0.5">
                          NIF: {pharm.nif}
                        </div>
                      </td>

                      {/* Localização */}
                      <td className="py-4 px-4 text-slate-700">
                        <div className="font-semibold">{pharm.province}</div>
                        <div className="text-[11px] text-slate-500">{pharm.municipality} • {pharm.districtOrBairro}</div>
                      </td>

                      {/* RT e OFA */}
                      <td className="py-4 px-4">
                        <div className="font-semibold text-slate-900">{pharm.responsavelTecnico}</div>
                        <div className="text-[11px] font-mono text-purple-800 bg-purple-50 inline-block px-1.5 py-0.5 rounded border border-purple-200 mt-0.5">
                          {pharm.carteiraProfissional}
                        </div>
                      </td>

                      {/* Documentação com Links Rápidos */}
                      <td className="py-4 px-4 space-y-1">
                        <button
                          type="button"
                          onClick={() => openDocumentViewer(pharm)}
                          className="text-left block text-[11px] text-emerald-800 hover:text-emerald-900 font-semibold hover:underline"
                        >
                          🏥 Licença: <span className="font-mono">{pharm.licencaMinsaNumber}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openDocumentViewer(pharm)}
                          className="text-left block text-[11px] text-slate-600 hover:text-slate-900 font-semibold hover:underline"
                        >
                          📄 Alvará: <span className="font-mono">{pharm.alvaraComercialNumber}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openDocumentViewer(pharm)}
                          className="text-[10px] text-purple-700 font-bold bg-purple-50 hover:bg-purple-100 px-2 py-0.5 rounded border border-purple-200 transition inline-block mt-0.5"
                        >
                          🔍 Inspecionar Documentos &rarr;
                        </button>
                      </td>

                      {/* Data de Registo */}
                      <td className="py-4 px-4 text-slate-500 text-[11px] font-medium whitespace-nowrap">
                        {new Date(pharm.createdAt).toLocaleDateString('pt-AO')}
                      </td>

                      {/* Estado */}
                      <td className="py-4 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase inline-flex items-center gap-1 ${
                            isApproved
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              : isPending
                              ? 'bg-amber-100 text-amber-900 border border-amber-200'
                              : 'bg-red-100 text-red-800 border border-red-200'
                          }`}
                        >
                          {isPending && <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>}
                          {isApproved && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>}
                          {isRejected && <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>}
                          {pharm.statusVerificacao}
                        </span>
                        {pharm.rejectionReason && (
                          <span
                            className="block text-[10px] text-red-600 truncate max-w-[150px] mt-1 cursor-pointer"
                            title={pharm.rejectionReason}
                          >
                            Motivo: {pharm.rejectionReason}
                          </span>
                        )}
                      </td>

                      {/* 3. Ações de Moderação */}
                      <td className="py-4 px-6 text-right whitespace-nowrap space-x-2">
                        {isPending && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleApprove(pharm.id)}
                              disabled={loadingId === pharm.id}
                              className="py-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition disabled:opacity-50"
                            >
                              {loadingId === pharm.id ? '...' : '✓ Aprovar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => openRejectModal(pharm)}
                              disabled={loadingId === pharm.id}
                              className="py-1.5 px-3 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs border border-red-200 transition disabled:opacity-50"
                            >
                              ✕ Rejeitar
                            </button>
                          </>
                        )}

                        {isApproved && (
                          <button
                            type="button"
                            onClick={() => openRejectModal(pharm)}
                            disabled={loadingId === pharm.id}
                            className="py-1 px-2.5 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 text-[11px] font-medium transition"
                            title="Revogar homologação ou suspender licença"
                          >
                            Suspender
                          </button>
                        )}

                        {isRejected && (
                          <button
                            type="button"
                            onClick={() => handleApprove(pharm.id)}
                            disabled={loadingId === pharm.id}
                            className="py-1.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs transition"
                          >
                            Reconsiderar
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

      </div>

      {/* 2. Visualizador de Documentos Modal */}
      <DocumentViewerModal
        isOpen={isViewerOpen}
        onClose={() => setIsViewerOpen(false)}
        pharmacy={viewingPharmacy}
        onApprove={handleApprove}
        onReject={(id) => {
          setIsViewerOpen(false);
          const pharm = pharmacies.find((p) => p.id === id);
          if (pharm) openRejectModal(pharm);
        }}
      />

      {/* Modal de Rejeição Fundamentada */}
      <RejectionModal
        isOpen={isRejectOpen}
        onClose={() => setIsRejectOpen(false)}
        pharmacy={rejectingPharmacy}
        onConfirmReject={handleConfirmReject}
      />

    </div>
  );
}

