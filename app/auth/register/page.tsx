'use client';

// ==============================================================================
// CasaFarma - Registo de Utente Comum (Customer)
// ==============================================================================

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ShieldCheck } from 'lucide-react';
import { registerCustomerAction } from '@/app/actions/auth';
import { AuthShell } from '@/components/auth/AuthShell';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Spinner } from '@/components/ui/Spinner';

export default function RegisterCustomerPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+244 9');
  const [nif, setNif] = useState('');
  const [password, setPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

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
    formData.append('termsAccepted', acceptedTerms ? 'true' : 'false');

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
    <AuthShell
      eyebrow={
        <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-brand">
          <ShieldCheck size={14} aria-hidden />
          Conta de utente
        </span>
      }
      title="Criar conta de utente"
      subtitle="Compre medicamentos e receba em casa com segurança sanitária em Angola."
      footer={
        <p>
          Já tem uma conta?{' '}
          <Link href="/auth/login" className="font-medium text-brand hover:underline">
            Iniciar sessão
          </Link>
        </p>
      }
    >
      {errorMessage && (
        <Alert tone="danger" icon={<AlertTriangle size={18} aria-hidden />} className="mb-5">
          {errorMessage}
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Nome completo"
          type="text"
          required
          autoComplete="name"
          placeholder="ex.: Manuel Domingos de Sousa"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />

        <Input
          label="Endereço de e-mail"
          type="email"
          required
          autoComplete="email"
          placeholder="manuel@exemplo.ao"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <Input
          label="Telefone de Angola (+244)"
          type="tel"
          required
          autoComplete="tel"
          placeholder="+244 923 000 000"
          hint="Operadoras nacionais: Unitel, Africell ou Movicel."
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />

        <Input
          label="NIF pessoal (opcional, para faturas)"
          type="text"
          inputMode="numeric"
          maxLength={10}
          placeholder="10 dígitos numéricos"
          value={nif}
          onChange={(e) => setNif(e.target.value)}
        />

        <Input
          label="Palavra-passe"
          type="password"
          required
          autoComplete="new-password"
          placeholder="Mínimo 8 caracteres (A-Z, a-z, 0-9)"
          hint="Use pelo menos 8 caracteres, com letras e números."
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <label className="flex items-start gap-2.5 rounded-md border border-border bg-surface-alt p-3 text-xs leading-relaxed text-text-secondary">
          <input
            type="checkbox"
            name="termsAccepted"
            required
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-brand"
          />
          <span>
            Li e aceito os{' '}
            <Link href="/legal/terms" className="font-medium text-brand hover:underline">
              Termos e Condições
            </Link>{' '}
            e a{' '}
            <Link href="/legal/privacy" className="font-medium text-brand hover:underline">
              Política de Privacidade
            </Link>
            , incluindo o tratamento de dados necessário à validação de receitas médicas.
          </span>
        </label>

        <Button type="submit" size="lg" disabled={loading} className="w-full gap-2">
          {loading && <Spinner size={18} />}
          {loading ? 'A criar conta…' : 'Concluir registo de utente'}
        </Button>
      </form>
    </AuthShell>
  );
}
