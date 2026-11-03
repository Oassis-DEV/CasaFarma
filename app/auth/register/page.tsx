'use client';

// ==============================================================================
// CasaFarma - Registo de Utente Comum (Customer)
// ==============================================================================

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { registerCustomerAction } from '@/app/actions/auth';

export default function RegisterCustomerPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+244 9');
  const [nif, setNif] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(null);

    const formData = new FormData();
    formData.append('fullName', fullName);
    formData.append('email', email);
    formData.append('phone', phone);
    formData.append('password', password);
    if (nif) formData.append('nif', nif);

    try {
      const result = await registerCustomerAction(formData);
      if (!result.success) {
        setErrorMessage(result.message || 'Erro ao realizar cadastro.');
        setLoading(false);
        return;
      }

      router.push(result.redirectUrl || '/dashboard/customer');
      router.refresh();
    } catch {
      setErrorMessage('Erro de comunicação com o servidor.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-emerald-600 text-white font-bold text-xl shadow-md mb-3">
          CF
        </div>
        <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          Criar Conta de Utente
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Compre medicamentos e receba em casa com segurança sanitária
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow-xl sm:rounded-2xl sm:px-10 border border-slate-200">
          {errorMessage && (
            <div className="mb-5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs">
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nome Completo *
              </label>
              <input
                type="text"
                required
                placeholder="ex: Manuel Domingos de Sousa"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 focus:bg-white outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Endereço de E-mail *
              </label>
              <input
                type="email"
                required
                placeholder="manuel@exemplo.ao"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 focus:bg-white outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Telefone de Angola (+244) *
              </label>
              <input
                type="text"
                required
                placeholder="+244 923 000 000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 focus:bg-white outline-none"
              />
              <span className="text-[11px] text-slate-500 mt-1 block">
                Operadoras nacionais: Unitel, Africell ou Movicel.
              </span>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                NIF Pessoal (Opcional - para faturas)
              </label>
              <input
                type="text"
                maxLength={10}
                placeholder="10 dígitos numéricos"
                value={nif}
                onChange={(e) => setNif(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 focus:bg-white outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Palavra-passe *
              </label>
              <input
                type="password"
                required
                placeholder="Mínimo 8 caracteres (A-Z, a-z, 0-9)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:ring-2 focus:ring-emerald-500 focus:bg-white outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 rounded-xl text-white font-medium text-sm bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 transition shadow-sm"
            >
              {loading ? 'A criar conta...' : 'Concluir Registo de Utente'}
            </button>
          </form>

          <div className="mt-5 text-center text-xs text-slate-600">
            Já tem uma conta?{' '}
            <Link href="/auth/login" className="text-emerald-700 font-semibold hover:underline">
              Iniciar Sessão
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

