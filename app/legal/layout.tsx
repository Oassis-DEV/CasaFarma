// ==============================================================================
// CasaFarma — layout das páginas legais
// ==============================================================================

import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { LEGAL_LAST_UPDATED, PRIVACY_EMAIL, SUPPORT_EMAIL } from '@/lib/legal';

export const metadata: Metadata = {
  title: 'Informação legal | CasaFarma Angola',
  description:
    'Termos e Condições, Política de Privacidade e Política de Cookies da CasaFarma Angola.',
};

const LINKS = [
  { href: '/legal/terms', label: 'Termos e Condições' },
  { href: '/legal/privacy', label: 'Privacidade' },
  { href: '/legal/cookies', label: 'Cookies' },
];

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="sticky top-0 z-20 border-b border-border bg-surface">
        <div className="mx-auto flex w-full max-w-[980px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-ink">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-brand text-surface">
              <ShieldCheck size={18} aria-hidden />
            </span>
            CasaFarma
          </Link>
          <nav aria-label="Documentos legais" className="flex flex-wrap items-center gap-1">
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-md px-2.5 py-1.5 text-xs font-medium text-text-secondary transition-colors hover:bg-surface-alt hover:text-ink"
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/marketplace"
              className="ml-1 inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-brand transition-colors hover:bg-surface-alt"
            >
              <ArrowLeft size={14} aria-hidden />
              Marketplace
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[820px] flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {children}

        <p className="mt-10 border-t border-border pt-4 text-xs leading-relaxed text-text-muted">
          Última atualização: {LEGAL_LAST_UPDATED}. Dúvidas sobre estes documentos:{' '}
          <a href={`mailto:${PRIVACY_EMAIL}`} className="font-medium text-brand hover:underline">
            {PRIVACY_EMAIL}
          </a>{' '}
          · Apoio ao utilizador:{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-brand hover:underline">
            {SUPPORT_EMAIL}
          </a>
          .
        </p>
      </main>
    </div>
  );
}
