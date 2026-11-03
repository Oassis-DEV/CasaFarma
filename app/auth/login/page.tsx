'use client';

// ==============================================================================
// CasaFarma - Portal Unificado de Acesso (Login Multi-Role)
// ==============================================================================

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  loginCustomerAction,
  loginPharmacyAction,
  loginAdminAction,
} from '@/app/actions/auth';

type LoginRole = 'CUSTOMER' | 'PHARMACY' | 'ADMIN';

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get('redirect');

  const [activeTab, setActiveTab] = useState<LoginRole>('CUSTOMER');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Estados dos formulários
  const [customerIdentifier, setCustomerIdentifier] = useState('');
  const [customerPassword, setCustomerPassword] = useState('');

  const [pharmacyEmail, setPharmacyEmail] = useState('');
  const [pharmacyPassword, setPharmacyPassword] = useState('');

  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  // Preenchimento rápido para demonstração/testes
  const fillDemo = (role: LoginRole) => {
    setErrorMessage(null);
    if (role === 'CUSTOMER') {
      setCustomerIdentifier('utente@casafarma.ao');
      setCustomerPassword('Utente2026!');
    } else if (role === 'PHARMACY') {
      // Demonstração com farmácia pendente ou aprovada
      setPharmacyEmail('central.luanda@casafarma.ao');
      setPharmacyPassword('Farmacia2026!');
    } else if (role === 'ADMIN') {
      setAdminEmail('admin@casafarma.ao');
      setAdminPassword('AdminCasaFarma2026!');
    }
  };

  const fillPendingPharmacyDemo = () => {
    setActiveTab('PHARMACY');
    setPharmacyEmail('viana.vida@casafarma.ao');
    setPharmacyPassword('Farmacia2026!');
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(null);

    const formData = new FormData();

    try {
      let result;
      if (activeTab === 'CUSTOMER') {
        formData.append('identifier', customerIdentifier);
        formData.append('password', customerPassword);
        result = await loginCustomerAction(formData);
      } else if (activeTab === 'PHARMACY') {
        formData.append('email', pharmacyEmail);
        formData.append('password', pharmacyPassword);
        result = await loginPharmacyAction(formData);
      } else {
        formData.append('email', adminEmail);
        formData.append('password', adminPassword);
        result = await loginAdminAction(formData);
      }

      if (!result.success) {
        setErrorMessage(result.message || 'Falha ao autenticar.');
        setLoading(false);
        return;
      }

      // Redirecionamento inteligente
      const target = redirectParam || result.redirectUrl || '/';
      router.push(target);
      router.refresh();
    } catch {
      setErrorMessage('Ocorreu um erro no servidor durante a tentativa de login.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-emerald-600 text-white font-bold text-2xl shadow-lg mb-4">
          CF
        </div>
        <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
          CasaFarma Angola
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Marketplace Regulado de Medicamentos e Saúde
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow-xl sm:rounded-2xl sm:px-10 border border-slate-200">
          
          {/* Seletor de Papel / Tabs */}
          <div className="flex border-b border-slate-200 mb-6 pb-2 space-x-1">
            <button
              type="button"
              onClick={() => { setActiveTab('CUSTOMER'); setErrorMessage(null); }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all text-center ${
                activeTab === 'CUSTOMER'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Utente
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab('PHARMACY'); setErrorMessage(null); }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all text-center ${
                activeTab === 'PHARMACY'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Farmácia
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab('ADMIN'); setErrorMessage(null); }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all text-center ${
                activeTab === 'ADMIN'
                  ? 'bg-purple-50 text-purple-700 border border-purple-200 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Auditor / Admin
            </button>
          </div>

          {/* Mensagem de Erro de Segurança */}
          {errorMessage && (
            <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start space-x-2">
              <span className="font-bold text-red-600">!</span>
              <div>{errorMessage}</div>
            </div>
          )}

          {/* Formulário Conforme o Papel Ativo */}
          <form onSubmit={handleSubmit} className="space-y-5">
            {activeTab === 'CUSTOMER' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    E-mail ou Telefone (+244)
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="ex: utente@casafarma.ao ou +244923456789"
                    value={customerIdentifier}
                    onChange={(e) => setCustomerIdentifier(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 focus:bg-white outline-none transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Palavra-passe
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={customerPassword}
                    onChange={(e) => setCustomerPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 focus:bg-white outline-none transition"
                  />
                </div>
              </>
            )}

            {activeTab === 'PHARMACY' && (
              <>
                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-900 text-xs">
                  Acesso reservado a farmácias licenciadas pelo <strong>MINSA/ARMED</strong> e com Responsável Técnico da <strong>OFA</strong>.
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    E-mail Institucional da Farmácia
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="farmacia@empresa.ao"
                    value={pharmacyEmail}
                    onChange={(e) => setPharmacyEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 focus:bg-white outline-none transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Palavra-passe Corporativa
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={pharmacyPassword}
                    onChange={(e) => setPharmacyPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 focus:bg-white outline-none transition"
                  />
                </div>
              </>
            )}

            {activeTab === 'ADMIN' && (
              <>
                <div className="p-3 bg-purple-50 rounded-xl border border-purple-200 text-purple-900 text-xs">
                  Autenticação restrita a auditores do <strong>MINSA</strong> e administradores autorizados na lista branca.
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    E-mail de Auditor Autorizado
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="admin@casafarma.ao"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-purple-500 focus:bg-white outline-none transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Chave de Acesso Administrativa
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-purple-500 focus:bg-white outline-none transition"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className={`w-full py-3 px-4 rounded-xl text-white font-medium text-sm transition shadow-sm ${
                activeTab === 'ADMIN'
                  ? 'bg-purple-700 hover:bg-purple-800 disabled:bg-purple-400'
                  : 'bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400'
              }`}
            >
              {loading ? 'A autenticar...' : 'Entrar no Sistema'}
            </button>
          </form>

          {/* Links para Cadastro */}
          <div className="mt-6 pt-6 border-t border-slate-100 text-center text-xs space-y-2">
            {activeTab === 'CUSTOMER' && (
              <p className="text-slate-600">
                Ainda não tem conta?{' '}
                <Link href="/auth/register" className="text-emerald-700 font-semibold hover:underline">
                  Criar conta de utente
                </Link>
              </p>
            )}

            {activeTab === 'PHARMACY' && (
              <p className="text-slate-600">
                Sua farmácia ainda não é credenciada?{' '}
                <Link href="/auth/register-pharmacy" className="text-emerald-700 font-semibold hover:underline">
                  Credenciar Farmácia com Alvará e MINSA
                </Link>
              </p>
            )}
          </div>

          {/* Atalhos Rápidos para Demonstração de Auditoria e Testes */}
          <div className="mt-6 p-3 bg-slate-100 rounded-xl text-[11px] text-slate-600 border border-slate-200">
            <p className="font-semibold text-slate-800 mb-1.5">⚡ Credenciais de Teste Pré-Configuradas:</p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => { setActiveTab('CUSTOMER'); fillDemo('CUSTOMER'); }}
                className="px-2 py-1 bg-white rounded border border-slate-300 hover:bg-slate-50"
              >
                Utente
              </button>
              <button
                type="button"
                onClick={() => { setActiveTab('PHARMACY'); fillDemo('PHARMACY'); }}
                className="px-2 py-1 bg-white rounded border border-slate-300 hover:bg-slate-50 text-emerald-800"
              >
                Farmácia Aprovada
              </button>
              <button
                type="button"
                onClick={fillPendingPharmacyDemo}
                className="px-2 py-1 bg-amber-50 rounded border border-amber-300 hover:bg-amber-100 text-amber-900"
              >
                Farmácia Pendente (Aviso)
              </button>
              <button
                type="button"
                onClick={() => { setActiveTab('ADMIN'); fillDemo('ADMIN'); }}
                className="px-2 py-1 bg-purple-50 rounded border border-purple-300 hover:bg-purple-100 text-purple-900"
              >
                Admin / MINSA
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

