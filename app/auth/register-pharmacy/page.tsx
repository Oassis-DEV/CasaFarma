'use client';

// ==============================================================================
// CasaFarma - Registo Regulatório de Farmácia / Distribuidor Credenciado
// ==============================================================================

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { registerPharmacyAction } from '@/app/actions/auth';
import { ANGOLA_PROVINCES } from '@/lib/auth/constants';

export default function RegisterPharmacyPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorList, setErrorList] = useState<string[]>([]);

  // Estados dos campos
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+244 9');
  const [password, setPassword] = useState('');

  const [tradeName, setTradeName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [nif, setNif] = useState('');

  const [alvaraComercialNumber, setAlvaraComercialNumber] = useState('');
  const [alvaraComercialUrl, setAlvaraComercialUrl] = useState('');

  const [licencaMinsaNumber, setLicencaMinsaNumber] = useState('');
  const [licencaMinsaUrl, setLicencaMinsaUrl] = useState('');

  const [responsavelTecnico, setResponsavelTecnico] = useState('');
  const [carteiraProfissional, setCarteiraProfissional] = useState('');

  const [province, setProvince] = useState<string>('Luanda');
  const [municipality, setMunicipality] = useState('');
  const [districtOrBairro, setDistrictOrBairro] = useState('');
  const [street, setStreet] = useState('');
  const [referencePoint, setReferencePoint] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(null);
    setErrorList([]);

    const formData = new FormData();
    formData.append('fullName', fullName);
    formData.append('email', email);
    formData.append('phone', phone);
    formData.append('password', password);

    formData.append('tradeName', tradeName);
    formData.append('legalName', legalName);
    formData.append('nif', nif);

    formData.append('alvaraComercialNumber', alvaraComercialNumber);
    formData.append('alvaraComercialUrl', alvaraComercialUrl);

    formData.append('licencaMinsaNumber', licencaMinsaNumber);
    formData.append('licencaMinsaUrl', licencaMinsaUrl);

    formData.append('responsavelTecnico', responsavelTecnico);
    formData.append('carteiraProfissional', carteiraProfissional);

    formData.append('province', province);
    formData.append('municipality', municipality);
    formData.append('districtOrBairro', districtOrBairro);
    formData.append('street', street);
    formData.append('referencePoint', referencePoint);

    try {
      const result = await registerPharmacyAction(formData);
      if (!result.success) {
        setErrorMessage(result.message || 'Falha no registo regulatório.');
        if (result.errors) setErrorList(result.errors);
        setLoading(false);
        return;
      }

      // Redireciona para o painel de pendente
      router.push(result.redirectUrl || '/dashboard/pharmacy/pending-approval');
      router.refresh();
    } catch {
      setErrorMessage('Erro de comunicação com o servidor regulatório.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        {/* Cabeçalho */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-emerald-600 text-white font-bold text-xl shadow-md mb-3">
            CF
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Credenciamento Sanitário de Farmácia
          </h1>
          <p className="mt-2 text-sm text-slate-600 max-w-xl mx-auto">
            Processo de adesão ao marketplace regulado CasaFarma em conformidade com as diretrizes do Ministério da Saúde de Angola (MINSA) e ARMED.
          </p>
        </div>

        {/* Box de Notificação Regulatória */}
        <div className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start space-x-3">
          <span className="text-xl">⚖️</span>
          <div>
            <p className="font-semibold text-amber-950 mb-0.5">Aviso Legal e Sanitário Obrigatório:</p>
            <p>
              Ao concluir o registo, a sua conta entrará automaticamente no estado <strong>PENDING (Em Análise)</strong>. As funcionalidades de venda, catálogo de medicamentos e gestão de estoque permanecerão bloqueadas até que a equipa de auditoria e inspeção farmacêutica valide a autenticidade do Alvará Comercial e da Licença MINSA.
            </p>
          </div>
        </div>

        {/* Erros Gerais */}
        {errorMessage && (
          <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs">
            <p className="font-bold mb-1">{errorMessage}</p>
            {errorList.length > 0 && (
              <ul className="list-disc list-inside space-y-0.5 mt-2">
                {errorList.map((err, idx) => (
                  <li key={idx}>{err}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Formulário Estruturado */}
        <form onSubmit={handleSubmit} className="bg-white shadow-xl rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-8">
          
          {/* Seção 1: Dados Comerciais e Societários */}
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2 border-b pb-2">
              <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center text-xs">1</span>
              <span>Identificação da Sociedade Comercial</span>
            </h3>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nome Comercial / Fantasia *
                </label>
                <input
                  type="text"
                  required
                  placeholder="ex: Farmácia Benguela Saúde"
                  value={tradeName}
                  onChange={(e) => setTradeName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Denominação Social (Razão Social) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="ex: Benguela Medicamentos & Cosméticos Lda."
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  NIF da Sociedade Comercial (Angola) *
                </label>
                <input
                  type="text"
                  required
                  maxLength={10}
                  placeholder="10 dígitos numéricos (ex: 5412345678)"
                  value={nif}
                  onChange={(e) => setNif(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Seção 2: Requisitos Regulatórios do MINSA e Alvará */}
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2 border-b pb-2">
              <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center text-xs">2</span>
              <span>Conformidade Sanitária e Licenças (MINSA / ARMED / OFA)</span>
            </h3>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Número do Alvará Comercial *
                </label>
                <input
                  type="text"
                  required
                  placeholder="ex: ALV-LUA-2025-4491"
                  value={alvaraComercialNumber}
                  onChange={(e) => setAlvaraComercialNumber(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  URL / Arquivo do Alvará Comercial (PDF ou Imagem) *
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://armazenamento.ao/docs/alvara.pdf"
                  value={alvaraComercialUrl}
                  onChange={(e) => setAlvaraComercialUrl(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nº da Licença de Funcionamento MINSA / ARMED *
                </label>
                <input
                  type="text"
                  required
                  placeholder="ex: MINSA-ARMED-2024-890"
                  value={licencaMinsaNumber}
                  onChange={(e) => setLicencaMinsaNumber(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  URL / Arquivo da Licença do MINSA *
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://armazenamento.ao/docs/licenca_minsa.pdf"
                  value={licencaMinsaUrl}
                  onChange={(e) => setLicencaMinsaUrl(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Farmacêutico Responsável Técnico (RT) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Nome completo do Farmacêutico"
                  value={responsavelTecnico}
                  onChange={(e) => setResponsavelTecnico(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Inscrição na Ordem dos Farmacêuticos (OFA) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="ex: OFA-8921-AO"
                  value={carteiraProfissional}
                  onChange={(e) => setCarteiraProfissional(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Seção 3: Localização Física em Angola */}
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2 border-b pb-2">
              <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center text-xs">3</span>
              <span>Localização Física do Estabelecimento Farmacêutico</span>
            </h3>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Província *
                </label>
                <select
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                >
                  {ANGOLA_PROVINCES.map((prov) => (
                    <option key={prov} value={prov}>
                      {prov}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Município *
                </label>
                <input
                  type="text"
                  required
                  placeholder="ex: Talatona, Belas, Luanda"
                  value={municipality}
                  onChange={(e) => setMunicipality(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Bairro / Distrito Urbano *
                </label>
                <input
                  type="text"
                  required
                  placeholder="ex: Morro Bento, Alvalade"
                  value={districtOrBairro}
                  onChange={(e) => setDistrictOrBairro(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Rua / Avenida *
                </label>
                <input
                  type="text"
                  required
                  placeholder="ex: Rua 21 de Janeiro, Prédio 4"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Ponto de Referência *
                </label>
                <input
                  type="text"
                  required
                  placeholder="ex: Próximo à Clínica Multiperfil"
                  value={referencePoint}
                  onChange={(e) => setReferencePoint(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Seção 4: Conta de Acesso do Administrador da Farmácia */}
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2 border-b pb-2">
              <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center text-xs">4</span>
              <span>Conta do Gestor da Farmácia</span>
            </h3>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nome do Gestor / Titular *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Nome do administrador da conta"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  E-mail Corporativo de Acesso *
                </label>
                <input
                  type="email"
                  required
                  placeholder="gerencia@farmacia.ao"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Telefone de Contacto (+244) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="+244 923 000 000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Palavra-passe Corporativa *
                </label>
                <input
                  type="password"
                  required
                  placeholder="Mínimo 8 caracteres (A-Z, a-z, 0-9)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Botão de Envio */}
          <div className="pt-4 border-t border-slate-200">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-4 rounded-xl text-white font-semibold text-sm bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 transition shadow-md"
            >
              {loading ? 'A submeter documentação ao MINSA...' : 'Submeter Credenciamento Regulatório (Estado PENDING)'}
            </button>
            <p className="mt-3 text-center text-xs text-slate-500">
              Ao submeter, declara sob compromisso de honra a veracidade dos documentos farmacêuticos apresentados.
            </p>
          </div>
        </form>

        <div className="mt-6 text-center text-xs text-slate-600">
          Já possui farmácia credenciada?{' '}
          <Link href="/auth/login" className="text-emerald-700 font-semibold hover:underline">
            Aceder ao Portal de Farmácias
          </Link>
        </div>
      </div>
    </div>
  );
}

