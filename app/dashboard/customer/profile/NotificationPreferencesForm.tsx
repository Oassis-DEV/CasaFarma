'use client';

// ==============================================================================
// CasaFarma - Preferências de notificação do utente (V1-014)
// Opt-in explícito por SMS e WhatsApp persistido na base de dados.
// ==============================================================================

import React, { useState } from 'react';
import { AlertTriangle, Bell, CheckCircle2, MessageSquare, Save, Smartphone } from 'lucide-react';
import { updateNotificationPreferencesAction } from '@/app/actions/profile';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { cn } from '@/lib/utils/cn';

interface Props {
  initialNotifySms: boolean;
  initialNotifyWhatsapp: boolean;
  phone: string;
}

export default function NotificationPreferencesForm({
  initialNotifySms,
  initialNotifyWhatsapp,
  phone,
}: Props) {
  const [notifySms, setNotifySms] = useState(initialNotifySms);
  const [notifyWhatsapp, setNotifyWhatsapp] = useState(initialNotifyWhatsapp);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    const formData = new FormData();
    formData.append('notifySms', notifySms ? 'true' : 'false');
    formData.append('notifyWhatsapp', notifyWhatsapp ? 'true' : 'false');

    try {
      const result = await updateNotificationPreferencesAction(formData);
      if (!result.success) {
        setErrorMessage(result.message || 'Não foi possível guardar as preferências.');
        return;
      }
      setSuccessMessage(result.message || 'Preferências guardadas com sucesso.');
    } catch {
      setErrorMessage('Erro de comunicação com o servidor. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <h2 id="notificacoes" className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-ink">
            <Bell size={16} className="text-brand" aria-hidden />
            Preferências de notificação
          </h2>
          <p className="text-xs text-text-muted">
            As notificações de encomenda e validação de receita são enviadas para{' '}
            <strong className="font-mono text-ink">{phone}</strong>.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Badge tone={notifySms ? 'success' : 'neutral'} size="sm">
            SMS: {notifySms ? 'Ativo' : 'Desativado'}
          </Badge>
          <Badge tone={notifyWhatsapp ? 'success' : 'neutral'} size="sm">
            WhatsApp: {notifyWhatsapp ? 'Ativo' : 'Desativado'}
          </Badge>
        </div>
      </div>

      {errorMessage && (
        <Alert tone="danger" icon={<AlertTriangle size={18} aria-hidden />}>
          {errorMessage}
        </Alert>
      )}

      {successMessage && (
        <Alert tone="success" icon={<CheckCircle2 size={18} aria-hidden />}>
          {successMessage}
        </Alert>
      )}

      <div className="space-y-3">
        <ChannelToggle
          id="notify-sms"
          icon={<MessageSquare size={18} className="text-brand" aria-hidden />}
          title="Notificações por SMS"
          description="Alertas curtos via rede Unitel, Africell ou Movicel quando o pedido é confirmado, sai para entrega ou é cancelado."
          checked={notifySms}
          onToggle={() => setNotifySms((prev) => !prev)}
        />

        <ChannelToggle
          id="notify-whatsapp"
          icon={<Smartphone size={18} className="text-brand" aria-hidden />}
          title="Notificações por WhatsApp"
          description="Mensagens detalhadas com resumo da receita médica, referência Multicaixa e instruções de entrega."
          checked={notifyWhatsapp}
          onToggle={() => setNotifyWhatsapp((prev) => !prev)}
        />
      </div>

      {!notifySms && !notifyWhatsapp && (
        <Alert tone="warning" icon={<AlertTriangle size={18} aria-hidden />}>
          Todos os canais automáticos estão desativados. Continuará a poder acompanhar o estado
          das encomendas e receitas diretamente na área &ldquo;Meus pedidos&rdquo;.
        </Alert>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <Button type="submit" variant="secondary" disabled={loading} className="gap-1.5">
          {loading ? <Spinner size={16} /> : <Save size={16} aria-hidden />}
          {loading ? 'A guardar…' : 'Guardar preferências'}
        </Button>
      </div>
    </form>
  );
}

function ChannelToggle({
  id,
  icon,
  title,
  description,
  checked,
  onToggle,
}: {
  id: string;
  icon: React.ReactNode;
  title: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div
      className={cn(
        'flex items-start justify-between gap-4 rounded-md border p-4 transition-colors',
        checked ? 'border-brand/40 bg-brand-tint/40' : 'border-border bg-surface-alt'
      )}
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 shrink-0">{icon}</span>
        <div className="space-y-0.5">
          <label htmlFor={id} className="block cursor-pointer text-sm font-bold text-ink">
            {title}
          </label>
          <p className="text-xs leading-relaxed text-text-secondary">{description}</p>
        </div>
      </div>

      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className={cn(
          'relative inline-flex h-7 w-12 shrink-0 items-center rounded-sm border-2 border-transparent p-0.5 transition-colors',
          checked ? 'bg-brand' : 'bg-border-strong'
        )}
      >
        <span
          className={cn(
            'inline-block h-5 w-5 rounded-sm bg-surface-raised transition-transform',
            checked ? 'translate-x-5' : 'translate-x-0'
          )}
        />
      </button>
    </div>
  );
}
