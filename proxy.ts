// ==============================================================================
// CasaFarma - Proxy de Segurança e Proteção RBAC (Next.js 16+)
// ==============================================================================

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifySessionToken } from '@/lib/auth/crypto';
import { COOKIE_SESSION_NAME } from '@/lib/auth/constants';

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Ler o token de sessão do cookie HTTP-Only
  const sessionCookie = request.cookies.get(COOKIE_SESSION_NAME);
  const session = sessionCookie?.value ? await verifySessionToken(sessionCookie.value) : null;

  const isAuthRoute = pathname.startsWith('/auth/');
  const isDashboardRoute = pathname.startsWith('/dashboard');

  // 1. Redirecionar utilizador já logado que tenta aceder a páginas de login/registo
  if (isAuthRoute && session) {
    if (session.role === 'ADMIN') {
      return NextResponse.redirect(new URL('/dashboard/admin', request.url));
    }
    if (session.role === 'PHARMACY_OWNER') {
      const target =
        session.verificationStatus === 'APPROVED'
          ? '/dashboard/pharmacy'
          : '/dashboard/pharmacy/pending-approval';
      return NextResponse.redirect(new URL(target, request.url));
    }
    return NextResponse.redirect(new URL('/dashboard/customer', request.url));
  }

  // 2. Proteção de rotas privadas (/dashboard/*)
  if (isDashboardRoute) {
    // Não autenticado -> login
    if (!session) {
      const loginUrl = new URL('/auth/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }

    // 2.1. Proteção de Rotas de Administrador (/dashboard/admin/*)
    if (pathname.startsWith('/dashboard/admin')) {
      if (session.role !== 'ADMIN') {
        const redirectTarget =
          session.role === 'PHARMACY_OWNER'
            ? session.verificationStatus === 'APPROVED'
              ? '/dashboard/pharmacy'
              : '/dashboard/pharmacy/pending-approval'
            : '/dashboard/customer';
        return NextResponse.redirect(new URL(redirectTarget, request.url));
      }
    }

    // 2.2. Proteção de Rotas de Farmácia (/dashboard/pharmacy/*)
    if (pathname.startsWith('/dashboard/pharmacy')) {
      // Bloquear clientes comuns
      if (session.role === 'CUSTOMER') {
        return NextResponse.redirect(new URL('/dashboard/customer', request.url));
      }

      // Regra de Verificação Regulatória MINSA:
      // Se a farmácia NÃO estiver APROVADA:
      const isApproved = session.verificationStatus === 'APPROVED' || session.role === 'ADMIN';
      const isPendingPage = pathname === '/dashboard/pharmacy/pending-approval';

      if (!isApproved) {
        // Bloquear qualquer rota de gestão de produtos/vendas/painel principal
        if (!isPendingPage) {
          return NextResponse.redirect(
            new URL('/dashboard/pharmacy/pending-approval', request.url)
          );
        }
      } else {
        // Se já está aprovada e tenta ir para a página de pendente, manda para o dashboard
        if (isPendingPage && session.role !== 'ADMIN') {
          return NextResponse.redirect(new URL('/dashboard/pharmacy', request.url));
        }
      }
    }

    // 2.3. Proteção de Rotas de Utente (/dashboard/customer/*)
    if (pathname.startsWith('/dashboard/customer')) {
      if (session.role === 'PHARMACY_OWNER') {
        const target =
          session.verificationStatus === 'APPROVED'
            ? '/dashboard/pharmacy'
            : '/dashboard/pharmacy/pending-approval';
        return NextResponse.redirect(new URL(target, request.url));
      }
    }
  }

  return NextResponse.next();
}

export default proxy;

export const config = {
  matcher: [
    /*
     * Matcher para aplicar em todas as rotas de auth e dashboards
     * Exclui arquivos estáticos, _next, imagens, favicon
     */
    '/dashboard/:path*',
    '/auth/:path*',
  ],
};

