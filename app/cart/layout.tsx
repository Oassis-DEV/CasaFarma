// ==============================================================================
// CasaFarma - Layout do Carrinho / Checkout
// Reutiliza a Navbar do Marketplace com espaçamento para a bottom bar mobile.
// ==============================================================================

import { connection } from 'next/server';
import MarketplaceNavbar from '@/components/marketplace/MarketplaceNavbar';
import { getPortalPath } from '@/lib/auth/portal';
import { getCurrentSession } from '@/lib/auth/session';

// A navbar reflete a sessão atual (Perfil/Sair em vez de Entrar).
export const instant = false;

export default async function CartLayout({ children }: { children: React.ReactNode }) {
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
      <footer className="hidden border-t border-border py-4 text-center text-xs text-text-muted sm:block">
        © 2026 CasaFarma Angola. Plataforma em conformidade com as normas do MINSA/ARMED.
      </footer>
    </div>
  );
}
