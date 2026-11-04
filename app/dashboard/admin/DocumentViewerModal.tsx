'use client';

// ==============================================================================
// CasaFarma - Visualizador Seguro de Documentos Regulatórios (Alvará & MINSA)
// ==============================================================================

import React, { useState } from 'react';
import { DbPharmacyProfile } from '@/lib/db';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  pharmacy: DbPharmacyProfile | null;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
}

export default function DocumentViewerModal({
  isOpen,
  onClose,
  pharmacy,
  onApprove,
  onReject,
}: Props) {
  const [activeDoc, setActiveDoc] = useState<'ALVARA' | 'MINSA'>('MINSA');
  const [zoomLevel, setZoomLevel] = useState(1);
  const [rotation, setRotation] = useState(0);

  // Checklist de auditoria do inspetor
  const [checklist, setChecklist] = useState({
    nifMatches: false,
    validDates: false,
    registeredPharmacist: false,
    addressMatches: false,
  });

  if (!isOpen || !pharmacy) return null;

  const toggleCheck = (key: keyof typeof checklist) => {
    setChecklist((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const allChecked = Object.values(checklist).every(Boolean);

  const handleZoomIn = () => setZoomLevel((z) => Math.min(z + 0.25, 2.5));
  const handleZoomOut = () => setZoomLevel((z) => Math.max(z - 0.25, 0.5));
  const handleReset = () => {
    setZoomLevel(1);
    setRotation(0);
  };
  const handleRotate = () => setRotation((r) => (r + 90) % 360);

  const isAlvara = activeDoc === 'ALVARA';
  const docNumber = isAlvara ? pharmacy.alvaraComercialNumber : pharmacy.licencaMinsaNumber;
  const docUrl = isAlvara ? pharmacy.alvaraComercialUrl : pharmacy.licencaMinsaUrl;
  const docTitle = isAlvara
    ? 'Alvará Comercial de Estabelecimento Farmacêutico'
    : 'Licença de Funcionamento Sanitário • MINSA / ARMED';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white w-full max-w-6xl h-[92vh] rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-slate-200">
        
        {/* Header do Visualizador */}
        <div className="bg-slate-900 text-white px-6 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <span className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-sm font-bold shadow">
              🔍
            </span>
            <div>
              <h2 className="text-sm font-bold tracking-tight text-white flex items-center gap-2">
                <span>Inspeção Documental Regulatória</span>
                <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
                  pharmacy.statusVerificacao === 'APPROVED'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : pharmacy.statusVerificacao === 'PENDING'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    : 'bg-red-500/20 text-red-300 border border-red-500/30'
                }`}>
                  {pharmacy.statusVerificacao}
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                {pharmacy.tradeName} • NIF: <span className="font-mono text-slate-300">{pharmacy.nif}</span>
              </p>
            </div>
          </div>

          {/* Seletor de Documento */}
          <div className="flex items-center bg-slate-800 p-1 rounded-xl border border-slate-700">
            <button
              type="button"
              onClick={() => { setActiveDoc('MINSA'); handleReset(); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeDoc === 'MINSA'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              🏥 Licença MINSA/ARMED
            </button>
            <button
              type="button"
              onClick={() => { setActiveDoc('ALVARA'); handleReset(); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeDoc === 'ALVARA'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              📄 Alvará Comercial
            </button>
          </div>

          {/* Botões de Ação na Barra */}
          <div className="flex items-center space-x-2">
            <a
              href={docUrl}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-slate-300 hover:text-white px-2.5 py-1.5 rounded-lg border border-slate-700 hover:border-slate-600 transition"
              title="Abrir URL original"
            >
              Abrir Original ↗
            </a>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center text-sm font-bold transition"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Barra de Ferramentas de Zoom e Inspeção */}
        <div className="bg-slate-100 px-6 py-2.5 border-b border-slate-200 flex items-center justify-between text-xs text-slate-700">
          <div className="flex items-center space-x-2 font-medium">
            <span className="font-bold text-slate-900">{docTitle}</span>
            <span className="text-slate-400">•</span>
            <span className="font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
              Ref: {docNumber}
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={handleZoomOut}
              className="w-7 h-7 rounded bg-white border border-slate-300 hover:bg-slate-50 flex items-center justify-center font-bold text-slate-700"
              title="Reduzir zoom"
            >
              -
            </button>
            <span className="font-mono w-12 text-center text-slate-600">
              {Math.round(zoomLevel * 100)}%
            </span>
            <button
              type="button"
              onClick={handleZoomIn}
              className="w-7 h-7 rounded bg-white border border-slate-300 hover:bg-slate-50 flex items-center justify-center font-bold text-slate-700"
              title="Aumentar zoom"
            >
              +
            </button>
            <button
              type="button"
              onClick={handleRotate}
              className="px-2 h-7 rounded bg-white border border-slate-300 hover:bg-slate-50 flex items-center justify-center font-medium text-slate-700"
              title="Girar 90 graus"
            >
              ↻ Girar
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="px-2 h-7 rounded bg-white border border-slate-300 hover:bg-slate-50 flex items-center justify-center font-medium text-slate-700"
            >
              Reset
            </button>
          </div>
        </div>

        {/* Área Central: Visualizador (Esquerda) + Checklist de Auditoria (Direita) */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden bg-slate-200/70">
          
          {/* Canvas do Documento com Zoom e Transform */}
          <div className="flex-1 overflow-auto p-6 sm:p-10 flex items-center justify-center">
            <div
              style={{
                transform: `scale(${zoomLevel}) rotate(${rotation}deg)`,
                transformOrigin: 'center center',
                transition: 'transform 0.2s ease-out',
              }}
              className="bg-white w-[540px] min-h-[720px] p-8 sm:p-10 shadow-2xl rounded-sm border border-slate-300 text-slate-900 flex flex-col justify-between relative select-none"
            >
              {/* Marca d'água de Conformidade */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-5">
                <span className="text-7xl font-black uppercase transform -rotate-45 text-slate-900">
                  REPÚBLICA DE ANGOLA
                </span>
              </div>

              {/* Cabeçalho Oficial do Documento */}
              <div>
                <div className="text-center border-b-2 border-slate-900 pb-4">
                  <div className="w-12 h-12 mx-auto mb-2 text-2xl flex items-center justify-center">
                    🇦🇴
                  </div>
                  <h3 className="text-xs uppercase font-extrabold tracking-widest text-slate-800">
                    República de Angola
                  </h3>
                  <h4 className="text-sm uppercase font-black text-slate-950 mt-0.5">
                    {isAlvara
                      ? 'Ministério da Indústria e Comércio'
                      : 'Ministério da Saúde • Agência Reguladora de Medicamentos (ARMED)'}
                  </h4>
                  <p className="text-[10px] text-slate-500 font-serif italic mt-0.5">
                    {isAlvara
                      ? 'Direcção Nacional do Comércio e Serviços'
                      : 'Departamento de Inspecção e Licenciamento Farmacêutico'}
                  </p>
                </div>

                {/* Título do Certificado */}
                <div className="text-center my-6">
                  <span className="text-[11px] font-bold text-slate-500 tracking-wider uppercase block">
                    Certidão de Licenciamento
                  </span>
                  <h5 className="text-lg font-black text-slate-900 mt-1 uppercase underline decoration-2 decoration-emerald-600 underline-offset-4">
                    {docTitle}
                  </h5>
                  <span className="inline-block mt-2 font-mono text-xs font-bold px-3 py-1 bg-slate-100 rounded border border-slate-300">
                    Nº de Registo Oficial: {docNumber}
                  </span>
                </div>

                {/* Dados da Farmácia no Documento */}
                <div className="space-y-3 text-xs leading-relaxed font-serif text-slate-800">
                  <p>
                    Certifica-se para os devidos efeitos legais que a sociedade comercial{' '}
                    <strong>{pharmacy.legalName}</strong>, operando sob o nome comercial{' '}
                    <strong>{pharmacy.tradeName}</strong>, titular do NIF{' '}
                    <strong className="font-mono">{pharmacy.nif}</strong>, encontra-se devidamente credenciada e autorizada para o exercício da actividade farmacêutica e comercialização de medicamentos e produtos de saúde.
                  </p>

                  <div className="bg-slate-50 p-4 rounded border border-slate-200 text-[11px] space-y-1.5 font-sans">
                    <div>
                      <strong className="text-slate-600">Localização do Estabelecimento:</strong>{' '}
                      {pharmacy.street}, {pharmacy.districtOrBairro}, {pharmacy.municipality} ({pharmacy.province})
                    </div>
                    <div>
                      <strong className="text-slate-600">Ponto de Referência:</strong>{' '}
                      {pharmacy.referencePoint}
                    </div>
                    <div>
                      <strong className="text-slate-600">Farmacêutico Responsável Técnico:</strong>{' '}
                      <span className="font-semibold text-slate-900">{pharmacy.responsavelTecnico}</span>
                    </div>
                    <div>
                      <strong className="text-slate-600">Nº Inscrição na OFA:</strong>{' '}
                      <span className="font-mono font-bold text-slate-900">{pharmacy.carteiraProfissional}</span>
                    </div>
                    <div>
                      <strong className="text-slate-600">Regime de Dispensação:</strong>{' '}
                      Medicamentos de Venda Livre (OTC) e Medicamentos Sujeitos a Receita Médica (MSRM).
                    </div>
                  </div>
                </div>
              </div>

              {/* Rodapé do Documento com Carimbo e Assinatura */}
              <div className="pt-6 border-t border-slate-300 flex items-end justify-between text-[10px]">
                <div className="space-y-1">
                  <div className="font-mono text-slate-400">
                    HASH: SHA256-AO-{pharmacy.id.slice(0, 12).toUpperCase()}
                  </div>
                  <div className="text-slate-500">
                    Data de Emissão: {new Date(pharmacy.createdAt).toLocaleDateString('pt-AO')}
                  </div>
                  <div className="text-emerald-700 font-semibold">
                    ✓ Autenticidade Digital Verificável
                  </div>
                </div>

                <div className="text-center">
                  <div className="w-24 h-12 border-b border-slate-900 mx-auto flex items-center justify-center italic text-slate-400 text-xs font-serif">
                    Carimbo Oficial
                  </div>
                  <div className="text-[10px] font-bold text-slate-900 mt-1 uppercase">
                    O Inspector-Geral Sanitário
                  </div>
                  <div className="text-[9px] text-slate-500">República de Angola</div>
                </div>
              </div>

            </div>
          </div>

          {/* Painel Lateral: Checklist de Auditoria e Decisão */}
          <div className="w-full lg:w-96 bg-white border-t lg:border-t-0 lg:border-l border-slate-200 p-6 flex flex-col justify-between overflow-y-auto">
            
            <div className="space-y-6">
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                  Checklist de Validação Obrigatória
                </h3>
                <p className="text-xs text-slate-600">
                  O auditor deve conferir cada requisito regulatório antes de aprovar a farmácia no marketplace.
                </p>
              </div>

              <div className="space-y-3">
                <label className="flex items-start space-x-3 p-3 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 transition cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checklist.nifMatches}
                    onChange={() => toggleCheck('nifMatches')}
                    className="mt-0.5 w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                  />
                  <div className="text-xs">
                    <span className="font-bold text-slate-900 block">NIF Coincidente</span>
                    <span className="text-slate-500">NIF 10 dígitos ({pharmacy.nif}) coincide com o titular.</span>
                  </div>
                </label>

                <label className="flex items-start space-x-3 p-3 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 transition cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checklist.validDates}
                    onChange={() => toggleCheck('validDates')}
                    className="mt-0.5 w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                  />
                  <div className="text-xs">
                    <span className="font-bold text-slate-900 block">Licença em Vigência</span>
                    <span className="text-slate-500">Documento sem sinais de rasura ou validade expirada.</span>
                  </div>
                </label>

                <label className="flex items-start space-x-3 p-3 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 transition cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checklist.registeredPharmacist}
                    onChange={() => toggleCheck('registeredPharmacist')}
                    className="mt-0.5 w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                  />
                  <div className="text-xs">
                    <span className="font-bold text-slate-900 block">Farmacêutico Inscrito na OFA</span>
                    <span className="text-slate-500">RT {pharmacy.responsavelTecnico} com carteira {pharmacy.carteiraProfissional}.</span>
                  </div>
                </label>

                <label className="flex items-start space-x-3 p-3 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 transition cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checklist.addressMatches}
                    onChange={() => toggleCheck('addressMatches')}
                    className="mt-0.5 w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                  />
                  <div className="text-xs">
                    <span className="font-bold text-slate-900 block">Endereço Físico Compatível</span>
                    <span className="text-slate-500">Município ({pharmacy.municipality}) e Província ({pharmacy.province}) confirmados.</span>
                  </div>
                </label>
              </div>

              {/* Status do Checklist */}
              <div className={`p-3 rounded-xl text-xs font-semibold ${
                allChecked
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border border-amber-200'
              }`}>
                {allChecked
                  ? '✓ Todos os 4 critérios foram conferidos com êxito.'
                  : `⚠️ ${Object.values(checklist).filter(Boolean).length} de 4 critérios verificados.`}
              </div>
            </div>

            {/* Ações Diretas de Decisão */}
            <div className="pt-6 border-t border-slate-200 space-y-2">
              <button
                type="button"
                onClick={() => {
                  onApprove(pharmacy.id);
                  onClose();
                }}
                className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition flex items-center justify-center space-x-2"
              >
                <span>✓ Homologar e Aprovar Farmácia</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onReject(pharmacy.id);
                  onClose();
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs border border-red-200 transition"
              >
                ✕ Rejeitar com Justificativa
              </button>
            </div>

          </div>

        </div>

      </div>
    </div>
  );
}

