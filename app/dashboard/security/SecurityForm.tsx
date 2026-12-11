'use client';

// ==============================================================================
// CasaFarma - Formulário de segurança
// Alteração de palavra-passe + revogação de outras sessões.
// ==============================================================================

import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, KeyRound, Loader2, LogOut, Save } from 'lucide-react';
import {
  changePasswordAction,
  revokeOtherSessionsAction,
} from '@/app/actions/security';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

export default function SecurityForm() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    const formData = new FormData();
    formData.append('currentPassword', currentPassword);
    formData.append('newPassword', newPassword);
    formData.append('confirmPassword', confirmPassword);

    try {
      const result = await changePasswordAction(formData);
      if (!result.success) {
        setErrorMessage(result.message || 'Não foi possível alterar a palavra-passe.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccessMessage(result.message || 'Palavra-passe alterada com sucesso.');
    } catch {
      setErrorMessage('Erro de comunicação com o servidor. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  const handleRevokeSessions = async () => {
    if (
      !window.confirm(
        'Encerrar todas as outras sessões? Terá de iniciar sessão novamente nos outros dispositivos.'
      )
    ) {
      return;
    }

    setRevoking(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const result = await revokeOtherSessionsAction();
      if (!result.success) {
        setErrorMessage(result.message || 'Não foi possível revogar as sessões.');
        return;
      }
      setSuccessMessage(result.message || 'Sessões revogadas com sucesso.');
    } catch {
      setErrorMessage('Erro de comunicação com o servidor. Tente novamente.');
    } finally {
      setRevoking(false);
    }
  };

  return (
    <div className="space-y-5">
      {errorMessage && (
        <Alert tone="danger" icon={<AlertTriangle size={18} aria-hidden />} title="Não foi possível">
          {errorMessage}
        </Alert>
      )}

      {successMessage && (
        <Alert tone="success" icon={<CheckCircle2 size={18} aria-hidden />} title="Concluído">
          {successMessage}
        </Alert>
      )}

      <form onSubmit={handleChangePassword} className="space-y-4" noValidate>
        <Input
          label="Palavra-passe atual"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          leadingIcon={<KeyRound size={16} aria-hidden />}
          required
        />

        <Input
          label="Nova palavra-passe"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          hint="Mínimo 8 caracteres, com maiúscula, minúscula e número."
          required
        />

        <Input
          label="Confirmar nova palavra-passe"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
        />

        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
          <Button type="submit" disabled={saving} className="gap-1.5">
            {saving ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Save size={16} aria-hidden />}
            {saving ? 'A guardar…' : 'Alterar palavra-passe'}
          </Button>
          <span className="text-xs text-text-muted">
            As outras sessões serão encerradas automaticamente.
          </span>
        </div>
      </form>

      <div className="space-y-2 border-t border-border pt-4">
        <h3 className="text-sm font-bold text-ink">Sessões em dispositivos</h3>
        <p className="text-xs leading-relaxed text-text-secondary">
          Se suspeita de acesso indevido, encerre todas as outras sessões. Este dispositivo
          mantém-se ligado.
        </p>
        <Button
          type="button"
          variant="secondary"
          onClick={handleRevokeSessions}
          disabled={revoking}
          className="gap-1.5"
        >
          {revoking ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <LogOut size={16} aria-hidden />}
          {revoking ? 'A revogar…' : 'Encerrar outras sessões'}
        </Button>
      </div>
    </div>
  );
}
