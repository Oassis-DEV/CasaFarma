// ==============================================================================
// CasaFarma - Layout do Marketplace (Consumidor Final)
// Inclui a Navbar responsiva e espaçamento para a bottom tab bar mobile.
// ==============================================================================

import { connection } from 'next/server';
import Link from 'next/link';
import MarketplaceNavbar from '@/components/marketplace/MarketplaceNavbar';
import { getPortalPath } from '@/lib/auth/portal';
import { getCurrentSession } from '@/lib/auth/session';

// A navbar mostra o perfil autenticado (ou "Entrar" para visitantes), pelo que
// o layout depende da sessão e não pode ser congelado no build.
export const instant = false;

export default async function MarketplaceLayout({ children }: { children: React.ReactNode }) {
  await connection();
  const session = await getCurrentSession();
  const user = session
    ? {
        fullName: session.fullName,
        role: session.role,
        accountHref: getPortalPath(session.role),
      }
    : null;

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <MarketplaceNavbar user={user} />
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 pb-24 sm:px-6 sm:pb-8 lg:px-8">
        {children}
      </main>
      <footer className="hidden border-t border-border bg-surface py-4 text-center text-xs text-text-muted sm:block">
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
