'use client';

// ==============================================================================
// CasaFarma - Formulário de perfil do utente
// Validação de formato no servidor; feedback acessível em português de Angola.
// ==============================================================================

import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Save, User } from 'lucide-react';
import { updateCustomerProfileAction } from '@/app/actions/profile';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Spinner } from '@/components/ui/Spinner';

interface Props {
  initialFullName: string;
  initialPhone: string;
  initialNif: string;
  email: string;
}

export default function ProfileForm({ initialFullName, initialPhone, initialNif, email }: Props) {
  const [fullName, setFullName] = useState(initialFullName);
  const [phone, setPhone] = useState(initialPhone);
  const [nif, setNif] = useState(initialNif);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    const formData = new FormData();
    formData.append('fullName', fullName);
    formData.append('phone', phone);
    formData.append('nif', nif);

    try {
      const result = await updateCustomerProfileAction(formData);
      if (!result.success) {
        setErrorMessage(result.message || 'Não foi possível guardar as alterações.');
        return;
      }
      setSuccessMessage(result.message || 'Perfil atualizado com sucesso.');
    } catch {
      setErrorMessage('Erro de comunicação com o servidor. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {errorMessage && (
        <Alert tone="danger" icon={<AlertTriangle size={18} aria-hidden />} title="Corrija os dados">
          {errorMessage}
        </Alert>
      )}

      {successMessage && (
        <Alert tone="success" icon={<CheckCircle2 size={18} aria-hidden />} title="Guardado">
          {successMessage}
        </Alert>
      )}

      <Input
        label="Nome completo"
        name="fullName"
        autoComplete="name"
        value={fullName}
        onChange={(e) => setFullName(e.target.value)}
        leadingIcon={<User size={16} aria-hidden />}
        hint="Nome que consta na receita médica e no comprovativo da encomenda."
        required
      />

      <Input
        label="Telefone"
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        hint="Formato angolano: +244 9XX XXX XXX."
        required
      />

      <Input
        label="NIF (opcional)"
        name="nif"
        inputMode="numeric"
        value={nif}
        onChange={(e) => setNif(e.target.value)}
        hint="10 dígitos. Necessário para fatura com dados fiscais."
      />

      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-ink">E-mail de acesso</span>
        <p className="rounded-md border border-border bg-surface-alt px-4 py-3 text-sm text-text-secondary">
          {email}
        </p>
        <p className="text-xs text-text-muted">
          A alteração de e-mail exige verificação do novo endereço e estará disponível numa
          próxima versão.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <Button type="submit" disabled={loading} className="gap-1.5">
          {loading ? <Spinner size={16} /> : <Save size={16} aria-hidden />}
          {loading ? 'A guardar…' : 'Guardar alterações'}
        </Button>
      </div>
    </form>
  );
}
