// ==============================================================================
// CasaFarma - Perfil do utente (Server Component)
// Lê a sessão no servidor e entrega apenas os campos editáveis ao formulário.
// ==============================================================================

import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { ArrowLeft, ArrowRight, Bell, MapPin, ShieldCheck, User } from 'lucide-react';
import { getCurrentSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { Alert } from '@/components/ui/Alert';
import { buttonClasses } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { formatDate } from '@/lib/utils/format';
import SecurityForm from '@/app/dashboard/security/SecurityForm';
import NotificationPreferencesForm from './NotificationPreferencesForm';
import ProfileForm from './ProfileForm';

export const instant = false;

export const metadata = {
  title: 'O meu perfil | CasaFarma Angola',
  description: 'Atualize os seus dados pessoais e fiscais na CasaFarma.',
  robots: { index: false, follow: false },
};

export default async function CustomerProfilePage() {
  await connection();

  const session = await getCurrentSession();
  if (!session || session.role !== 'CUSTOMER') {
    redirect('/auth/login?redirect=/dashboard/customer/profile');
  }

  const [user, addresses] = await Promise.all([
    db.user.findById(session.userId),
    db.address.listByUser(session.userId),
  ]);
  if (!user) {
    redirect('/auth/login');
  }

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="sticky top-0 z-20 border-b border-border bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link
            href="/dashboard/customer"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-brand hover:underline"
          >
            <ArrowLeft size={16} aria-hidden />
            Voltar ao painel
          </Link>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-text-muted">
            <User size={14} aria-hidden />
            Perfil do utente
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[820px] flex-1 space-y-5 px-4 py-6 pb-24 sm:px-6 sm:pb-8 lg:px-8">
        <div className="space-y-1">
          <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
            Os meus dados
          </h1>
          <p className="text-sm leading-relaxed text-text-secondary">
            Estes dados são usados na validação de receitas e no comprovativo de cada
            encomenda. Mantenha o telefone atualizado para receber as notificações de entrega.
          </p>
        </div>

        <nav aria-label="Secções do perfil" className="flex flex-wrap gap-2">
          {[
            { href: '#dados', label: 'Dados pessoais', Icon: User },
            { href: '#seguranca', label: 'Segurança', Icon: ShieldCheck },
            { href: '#notificacoes', label: 'Notificações', Icon: Bell },
            { href: '#moradas', label: 'Moradas', Icon: MapPin },
          ].map(({ href, label, Icon }) => (
            <a
              key={href}
              href={href}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-sm font-medium text-brand transition-colors hover:bg-surface-alt"
            >
              <Icon size={16} strokeWidth={1.75} aria-hidden />
              {label}
            </a>
          ))}
        </nav>

        <Card id="dados" className="scroll-mt-24 p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <User size={16} className="text-brand" aria-hidden />
            <h2 className="text-sm font-bold uppercase tracking-wider text-ink">
              Dados pessoais
            </h2>
          </div>
          <ProfileForm
            initialFullName={user.fullName}
            initialPhone={user.phone}
            initialNif={user.nif ?? ''}
            email={user.email}
          />
        </Card>

        <Card id="seguranca" className="scroll-mt-24 p-5 sm:p-6">
          <div className="mb-4 space-y-1">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-ink">
              <ShieldCheck size={16} className="text-brand" aria-hidden />
              Segurança
            </h2>
            <p className="text-sm leading-relaxed text-text-secondary">
              Altere a palavra-passe e encerre sessões em dispositivos que já não utiliza.
            </p>
          </div>
          <SecurityForm />
        </Card>

        <Card id="notificacoes" className="scroll-mt-24 p-5 sm:p-6">
          <NotificationPreferencesForm
            initialNotifySms={user.notifySms}
            initialNotifyWhatsapp={user.notifyWhatsapp}
            phone={user.phone}
          />
        </Card>

        <Card id="moradas" className="scroll-mt-24 flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="space-y-1">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-ink">
              <MapPin size={16} className="text-brand" aria-hidden />
              Livro de endereços ({addresses.length})
            </h2>
            <p className="text-sm text-text-secondary">
              Guarde as suas moradas habituais em Angola para preencher automaticamente o checkout.
            </p>
          </div>
          <Link
            href="/dashboard/customer/addresses"
            className={buttonClasses({ variant: 'secondary', className: 'shrink-0 gap-1.5' })}
          >
            Gerir moradas
            <ArrowRight size={16} aria-hidden />
          </Link>
        </Card>

        <Card className="space-y-3 p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-ink">
            Estado da conta
          </h2>
          <dl className="divide-y divide-border text-sm">
            <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
              <dt className="text-xs text-text-muted">Tipo de conta</dt>
              <dd className="font-medium text-ink">Utente comum</dd>
            </div>
            <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
              <dt className="text-xs text-text-muted">Conta criada em</dt>
              <dd className="font-medium text-ink">{formatDate(user.createdAt)}</dd>
            </div>
            <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
              <dt className="text-xs text-text-muted">Última atualização</dt>
              <dd className="font-medium text-ink">{formatDate(user.updatedAt)}</dd>
            </div>
          </dl>
          <Alert tone="info" icon={<ShieldCheck size={18} aria-hidden />} title="Dados protegidos">
            Os seus dados são tratados apenas para prestação do serviço, cumprimento de
            obrigações sanitárias e emissão de comprovativos. Não partilhamos receitas com
            terceiros sem o seu consentimento.
          </Alert>
        </Card>
      </main>
    </div>
  );
}
