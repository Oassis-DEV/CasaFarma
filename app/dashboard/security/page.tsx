// ==============================================================================
// CasaFarma - Segurança da conta (Server Component)
// Alteração de palavra-passe e revogação de sessões para qualquer papel.
// ==============================================================================

import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { ArrowLeft, KeyRound, ShieldCheck } from 'lucide-react';
import { getCurrentSession } from '@/lib/auth/session';
import { Card } from '@/components/ui/Card';
import SecurityForm from './SecurityForm';

export const instant = false;

export const metadata: Metadata = {
  title: 'Segurança da conta | CasaFarma Angola',
  description: 'Altere a palavra-passe e reveja as sessões ativas da sua conta CasaFarma.',
  robots: { index: false, follow: false },
};

function dashboardForRole(role: 'CUSTOMER' | 'PHARMACY_OWNER' | 'ADMIN'): string {
  if (role === 'ADMIN') return '/dashboard/admin';
  if (role === 'PHARMACY_OWNER') return '/dashboard/pharmacy';
  return '/dashboard/customer';
}

const ROLE_LABEL: Record<'CUSTOMER' | 'PHARMACY_OWNER' | 'ADMIN', string> = {
  CUSTOMER: 'Utente',
  PHARMACY_OWNER: 'Farmácia',
  ADMIN: 'Administração / MINSA',
};

export default async function SecurityPage() {
  await connection();

  const session = await getCurrentSession();
  if (!session) {
    redirect('/auth/login?redirect=/dashboard/security');
  }

  // No utente, a segurança faz parte da área de perfil.
  if (session.role === 'CUSTOMER') {
    redirect('/dashboard/customer/profile#seguranca');
  }

  const backHref = dashboardForRole(session.role);

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="sticky top-0 z-20 border-b border-border bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link
            href={backHref}
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-brand hover:underline"
          >
            <ArrowLeft size={16} aria-hidden />
            Voltar ao painel
          </Link>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-text-muted">
            <ShieldCheck size={14} aria-hidden />
            Segurança
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[820px] flex-1 space-y-5 px-4 py-6 pb-24 sm:px-6 sm:pb-8 lg:px-8">
        <div className="space-y-1">
          <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
            Segurança da conta
          </h1>
          <p className="text-sm leading-relaxed text-text-secondary">
            Altere a palavra-passe regularmente e encerre sessões em dispositivos que já não
            utiliza. Ao alterar a palavra-passe, todas as outras sessões são revogadas.
          </p>
        </div>

        <Card className="space-y-1 p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-ink">Conta</h2>
          <dl className="divide-y divide-border text-sm">
            <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
              <dt className="text-xs text-text-muted">E-mail de acesso</dt>
              <dd className="break-all font-medium text-ink">{session.email}</dd>
            </div>
            <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
              <dt className="text-xs text-text-muted">Tipo de conta</dt>
              <dd className="font-medium text-ink">{ROLE_LABEL[session.role]}</dd>
            </div>
          </dl>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <KeyRound size={18} aria-hidden className="text-brand" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-ink">
              Alterar palavra-passe
            </h2>
          </div>
          <SecurityForm />
        </Card>
      </main>
    </div>
  );
}
