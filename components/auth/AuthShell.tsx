import React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils/cn';

export interface AuthShellProps {
  title: string;
  subtitle?: string;
  eyebrow?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: 'md' | '2xl' | '3xl';
  className?: string;
}

const widthClasses = {
  md: 'max-w-md',
  '2xl': 'max-w-2xl',
  '3xl': 'max-w-3xl',
} as const;

/**
 * Moldura comum dos fluxos de autenticação/registo: marca, título e
 * superfície plana. Sem sombras nem gradientes.
 */
export function AuthShell({
  title,
  subtitle,
  eyebrow,
  children,
  footer,
  width = 'md',
  className,
}: AuthShellProps) {
  return (
    <div className={cn('flex min-h-screen flex-col bg-surface', className)}>
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5" aria-label="CasaFarma — início">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-brand text-sm font-bold text-surface">
              CF
            </span>
            <span className="leading-none">
              <span className="block text-base font-bold tracking-tight text-ink">CasaFarma</span>
              <span className="block text-[11px] font-medium uppercase tracking-wider text-brand">
                Angola · Saúde
              </span>
            </span>
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-start justify-center px-4 py-10 sm:items-center sm:px-6">
        <div className={cn('w-full space-y-6', widthClasses[width])}>
          <div className="space-y-2 text-center">
            {eyebrow}
            <h1 className="text-2xl font-bold leading-tight tracking-tight text-ink">{title}</h1>
            {subtitle && (
              <p className="mx-auto max-w-prose text-sm leading-relaxed text-text-secondary">
                {subtitle}
              </p>
            )}
          </div>

          <div className="rounded-lg border border-border bg-surface-raised p-5 sm:p-8">
            {children}
          </div>

          {footer && (
            <div className="space-y-3 text-center text-sm text-text-secondary">{footer}</div>
          )}
        </div>
      </main>

      <footer className="border-t border-border py-4 text-center text-xs text-text-muted">
        <nav aria-label="Informação legal" className="mb-1.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <Link href="/legal/terms" className="font-medium text-text-secondary hover:text-brand hover:underline">
            Termos
          </Link>
          <Link href="/legal/privacy" className="font-medium text-text-secondary hover:text-brand hover:underline">
            Privacidade
          </Link>
          <Link href="/legal/cookies" className="font-medium text-text-secondary hover:text-brand hover:underline">
            Cookies
          </Link>
        </nav>
        © 2026 CasaFarma Angola. Plataforma em conformidade com as normas do MINSA/ARMED.
      </footer>
    </div>
  );
}
