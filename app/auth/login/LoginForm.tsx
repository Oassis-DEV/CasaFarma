'use client';

// ==============================================================================
// CasaFarma - Portal Unificado de Acesso (Login Multi-Role)
// ==============================================================================

import React, { Suspense, useLayoutEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertTriangle, ShieldCheck } from 'lucide-react';
import {
  loginCustomerAction,
  loginPharmacyAction,
  loginAdminAction,
} from '@/app/actions/auth';
import { AuthShell } from '@/components/auth/AuthShell';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Spinner } from '@/components/ui/Spinner';
import { cn } from '@/lib/utils/cn';
import type { DemoCredentials } from '@/lib/auth/demoCredentials';

type LoginRole = 'CUSTOMER' | 'PHARMACY' | 'ADMIN';

const roleTabs: { id: LoginRole; label: string }[] = [
  { id: 'CUSTOMER', label: 'Utente' },
  { id: 'PHARMACY', label: 'Farmácia' },
  { id: 'ADMIN', label: 'Auditor' },
];

export default function LoginForm({
  demoCredentials,
}: {
  demoCredentials: DemoCredentials | null;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-surface">
          <span className="flex items-center gap-2 text-sm text-text-muted">
            <Spinner label="A carregar portal de acesso" />
            A carregar portal de acesso…
          </span>
        </div>
      }
    >
      <LoginFormFields demoCredentials={demoCredentials} />
    </Suspense>
  );
}

function LoginFormFields({
  demoCredentials,
}: {
  demoCredentials: DemoCredentials | null;
}) {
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

  // Com `cacheComponents`, o Next mantém esta rota viva (React Activity) em vez
  // de a desmontar. Este cleanup garante que, ao voltar ao login depois do
  // logout, o botão não reaparece travado em "A autenticar..." com as senhas
  // do login anterior ainda em memória.
  useLayoutEffect(() => {
    return () => {
      setLoading(false);
      setErrorMessage(null);
      setCustomerPassword('');
      setPharmacyPassword('');
      setAdminPassword('');
    };
  }, []);

  // Preenchimento rápido para demonstração/testes. As credenciais só são
  // passadas pelo servidor fora de produção, pelo que nunca entram no bundle
  // de uma build de produção.
  const fillDemo = (role: LoginRole) => {
    if (!demoCredentials) return;
    setErrorMessage(null);
    if (role === 'CUSTOMER' && demoCredentials.customer) {
      setCustomerIdentifier(demoCredentials.customer.identifier);
      setCustomerPassword(demoCredentials.customer.password);
    } else if (role === 'PHARMACY' && demoCredentials.pharmacyApproved) {
      setPharmacyEmail(demoCredentials.pharmacyApproved.identifier);
      setPharmacyPassword(demoCredentials.pharmacyApproved.password);
    } else if (role === 'ADMIN' && demoCredentials.admin) {
      setAdminEmail(demoCredentials.admin.identifier);
      setAdminPassword(demoCredentials.admin.password);
    }
  };

  const fillPendingPharmacyDemo = () => {
    if (!demoCredentials?.pharmacyPending) return;
    setActiveTab('PHARMACY');
    setPharmacyEmail(demoCredentials.pharmacyPending.identifier);
    setPharmacyPassword(demoCredentials.pharmacyPending.password);
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setErrorMessage(null);

    // Só aceita destinos internos; impede open redirect para domínios externos.
    const safeRedirect = (value: string | null): string | null => {
      if (!value) return null;
      try {
        const url = new URL(value, window.location.origin);
        if (url.origin !== window.location.origin) return null;
        return `${url.pathname}${url.search}${url.hash}`;
      } catch {
        return null;
      }
    };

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
        return;
      }

      // Redirecionamento inteligente. `replace` evita manter a página de login
      // no histórico; `refresh` é desnecessário e pode cancelar a navegação.
      const target = safeRedirect(redirectParam) || result.redirectUrl || '/';
      router.replace(target);
    } catch {
      setErrorMessage('Ocorreu um erro no servidor durante a tentativa de login.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      eyebrow={
        <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-brand">
          <ShieldCheck size={14} aria-hidden />
          Acesso regulado
        </span>
      }
      title="Entrar na CasaFarma"
      subtitle="Marketplace de medicamentos com farmácias licenciadas pelo MINSA/ARMED em Angola."
    >
      {/* Seletor de Papel */}
      <div
        role="tablist"
        aria-label="Tipo de conta"
        className="grid grid-cols-3 gap-1 rounded-md border border-border bg-surface-alt p-1"
      >
        {roleTabs.map((tab) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`login-tab-${tab.id.toLowerCase()}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls="login-panel"
              onClick={() => {
                setActiveTab(tab.id);
                setErrorMessage(null);
              }}
              className={cn(
                'min-h-11 rounded-sm px-2 text-sm font-medium transition-colors',
                selected
                  ? 'bg-surface-raised text-ink shadow-none ring-1 ring-border'
                  : 'text-text-muted hover:text-ink'
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {errorMessage && (
        <Alert
          tone="danger"
          icon={<AlertTriangle size={18} aria-hidden />}
          className="mt-5"
        >
          {errorMessage}
        </Alert>
      )}

      {/* Formulário conforme o papel ativo */}
      <form
        onSubmit={handleSubmit}
        id="login-panel"
        role="tabpanel"
        aria-labelledby={`login-tab-${activeTab.toLowerCase()}`}
        className="mt-5 space-y-4"
      >
        {activeTab === 'CUSTOMER' && (
          <>
            <Input
              label="E-mail ou telefone (+244)"
              type="text"
              required
              autoComplete="username"
              placeholder="ex.: utente@casafarma.ao ou +244 923 456 789"
              value={customerIdentifier}
              onChange={(e) => setCustomerIdentifier(e.target.value)}
            />

            <Input
              label="Palavra-passe"
              type="password"
              required
              autoComplete="current-password"
              placeholder="••••••••"
              value={customerPassword}
              onChange={(e) => setCustomerPassword(e.target.value)}
            />
          </>
        )}

        {activeTab === 'PHARMACY' && (
          <>
            <Alert tone="warning" icon={<ShieldCheck size={18} aria-hidden />}>
              Acesso reservado a farmácias licenciadas pelo{' '}
              <strong className="text-ink">MINSA/ARMED</strong> com Responsável Técnico inscrito
              na <strong className="text-ink">OFA</strong>.
            </Alert>

            <Input
              label="E-mail institucional da farmácia"
              type="email"
              required
              autoComplete="username"
              placeholder="farmacia@empresa.ao"
              value={pharmacyEmail}
              onChange={(e) => setPharmacyEmail(e.target.value)}
            />

            <Input
              label="Palavra-passe corporativa"
              type="password"
              required
              autoComplete="current-password"
              placeholder="••••••••"
              value={pharmacyPassword}
              onChange={(e) => setPharmacyPassword(e.target.value)}
            />
          </>
        )}

        {activeTab === 'ADMIN' && (
          <>
            <Alert tone="info" icon={<ShieldCheck size={18} aria-hidden />}>
              Autenticação restrita a auditores do{' '}
              <strong className="text-ink">MINSA</strong> e administradores autorizados na lista
              branca.
            </Alert>

            <Input
              label="E-mail de auditor autorizado"
              type="email"
              required
              autoComplete="username"
              placeholder="admin@casafarma.ao"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
            />

            <Input
              label="Chave de acesso administrativa"
              type="password"
              required
              autoComplete="current-password"
              placeholder="••••••••"
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
            />
          </>
        )}

        <Button type="submit" size="lg" disabled={loading} className="w-full gap-2">
          {loading && <Spinner size={18} />}
          {loading ? 'A autenticar…' : 'Entrar no sistema'}
        </Button>
      </form>

      {/* Links para cadastro */}
      <div className="mt-5 space-y-2 border-t border-border pt-5 text-center text-sm text-text-secondary">
        {activeTab === 'CUSTOMER' && (
          <p>
            Ainda não tem conta?{' '}
            <Link href="/auth/register" className="font-medium text-brand hover:underline">
              Criar conta de utente
            </Link>
          </p>
        )}

        {activeTab === 'PHARMACY' && (
          <p>
            A sua farmácia ainda não é credenciada?{' '}
            <Link
              href="/auth/register-pharmacy"
              className="font-medium text-brand hover:underline"
            >
              Credenciar farmácia com alvará e MINSA
            </Link>
          </p>
        )}
      </div>

      {/* Credenciais de demonstração — só o servidor fora de produção as envia */}
      {demoCredentials ? (
        <details className="mt-5 rounded-md border border-border bg-surface-alt p-3">
          <summary className="flex min-h-11 cursor-pointer list-none items-center text-sm font-medium text-text-secondary [&::-webkit-details-marker]:hidden">
            Credenciais de demonstração
          </summary>
          <div className="mt-2 flex flex-wrap gap-2">
            {demoCredentials.customer ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setActiveTab('CUSTOMER');
                  fillDemo('CUSTOMER');
                }}
                className="text-sm"
              >
                Utente
              </Button>
            ) : null}
            {demoCredentials.pharmacyApproved ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setActiveTab('PHARMACY');
                  fillDemo('PHARMACY');
                }}
                className="text-sm"
              >
                Farmácia aprovada
              </Button>
            ) : null}
            {demoCredentials.pharmacyPending ? (
              <Button
                variant="secondary"
                onClick={fillPendingPharmacyDemo}
                className="text-sm"
              >
                Farmácia pendente
              </Button>
            ) : null}
            {demoCredentials.admin ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setActiveTab('ADMIN');
                  fillDemo('ADMIN');
                }}
                className="text-sm"
              >
                Admin / MINSA
              </Button>
            ) : null}
          </div>
        </details>
      ) : null}
    </AuthShell>
  );
}
