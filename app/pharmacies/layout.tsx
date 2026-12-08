// ==============================================================================
// CasaFarma - Layout público do diretório de farmácias
// Mantém a navbar session-aware e o mesmo enquadramento do marketplace.
// ==============================================================================

import { connection } from 'next/server';
import MarketplaceNavbar from '@/components/marketplace/MarketplaceNavbar';
import { getPortalPath } from '@/lib/auth/portal';
import { getCurrentSession } from '@/lib/auth/session';

export const instant = false;

export default async function PharmaciesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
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
        © 2026 CasaFarma Angola. Farmácias verificadas pelo MINSA/ARMED e pela Ordem dos
        Farmacêuticos de Angola.
      </footer>
    </div>
  );
}
