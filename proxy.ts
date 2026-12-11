// ==============================================================================
// CasaFarma - Proxy de Segurança e Proteção RBAC (Next.js 16+)
// ==============================================================================

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifySessionToken } from '@/lib/auth/crypto';
import { COOKIE_SESSION_NAME } from '@/lib/auth/constants';
import { db } from '@/lib/db';
import {
  clientIpFromHeaders,
  consumeRateLimit,
  rateLimitKey,
  RATE_LIMITS,
} from '@/lib/security/rateLimit';

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 0. Guarda de surto para POSTs sensíveis. O limite por utilizador/identifier
  // é aplicado nas server actions; aqui garantimos um 429 real por IP antes de
  // a ação chegar ao runtime da aplicação.
  const isSensitivePost =
    request.method === 'POST' &&
    (pathname === '/auth/login' ||
      pathname === '/auth/register' ||
      pathname === '/auth/register-pharmacy' ||
      pathname === '/cart');
  if (isSensitivePost) {
    const ip = clientIpFromHeaders((name) => request.headers.get(name));
    const rate = await consumeRateLimit(
      rateLimitKey('proxy:post:ip', ip),
      RATE_LIMITS.proxyPostIp
    );
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: 'Demasiados pedidos. Tente novamente mais tarde.',
          code: 'RATE_LIMITED',
        },
        {
          status: 429,
          headers: { 'Retry-After': String(rate.retryAfterSeconds) },
        }
      );
    }
  }

  // Ler o token de sessão do cookie HTTP-Only
  const sessionCookie = request.cookies.get(COOKIE_SESSION_NAME);
  let session = sessionCookie?.value ? await verifySessionToken(sessionCookie.value) : null;

  // Validar a versão da sessão contra a base de dados: tokens emitidos antes de
  // uma alteração de palavra-passe/revogação deixam de ser aceites, mesmo que a
  // assinatura HMAC ainda seja válida. Evita ciclos de redirect entre o proxy e
  // as páginas que já validam `getCurrentSession()`.
  if (session) {
    const user = await db.user.findById(session.userId);
    if (
      !user ||
      !user.isActive ||
      (user.sessionVersion ?? 0) !== session.sessionVersion ||
      user.role !== session.role
    ) {
      session = null;
    }
  }

  const isAuthRoute = pathname.startsWith('/auth/');
  const isDashboardRoute = pathname.startsWith('/dashboard');
  const isTestingRoute = pathname === '/testing' || pathname.startsWith('/testing/');
  // Páginas que só fazem sentido para o utente autenticado. O guard no proxy
  // garante um 307 real (em vez de um shell 200 com redirect RSC em produção).
  const isCustomerOnlyRoute =
    pathname === '/orders' ||
    pathname.startsWith('/orders/') ||
    pathname === '/cart/success';

  // Helper para obter o status vivo da farmácia na base de dados
  const getLivePharmacyStatus = async (userId: string, fallbackStatus?: string) => {
    const profile = await db.pharmacyProfile.findByUserId(userId);
    return profile?.statusVerificacao ?? fallbackStatus;
  };

  // 0. Painel de Testes & QA: acesso exclusivo de administradores autenticados,
  // em qualquer ambiente (expõe impersonação e reset da base de dados).
  if (isTestingRoute) {
    if (!session) {
      const loginUrl = new URL('/auth/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (session.role !== 'ADMIN') {
      const target =
        session.role === 'PHARMACY_OWNER'
          ? '/dashboard/pharmacy'
          : '/dashboard/customer';
      return NextResponse.redirect(new URL(target, request.url));
    }
  }

  // 0.1. Páginas exclusivas do utente (/orders e confirmação de checkout).
  if (isCustomerOnlyRoute) {
    if (!session) {
      const loginUrl = new URL('/auth/login', request.url);
      loginUrl.searchParams.set('redirect', `${pathname}${request.nextUrl.search}`);
      return NextResponse.redirect(loginUrl);
    }
    if (session.role === 'ADMIN') {
      return NextResponse.redirect(new URL('/dashboard/admin', request.url));
    }
    if (session.role === 'PHARMACY_OWNER') {
      const liveStatus = await getLivePharmacyStatus(session.userId, session.verificationStatus);
      const target =
        liveStatus === 'APPROVED'
          ? '/dashboard/pharmacy'
          : '/dashboard/pharmacy/pending-approval';
      return NextResponse.redirect(new URL(target, request.url));
    }
  }

  // 1. Redirecionar utilizador já logado que tenta aceder a páginas de login/registo
  if (isAuthRoute && session) {
    if (session.role === 'ADMIN') {
      return NextResponse.redirect(new URL('/dashboard/admin', request.url));
    }
    if (session.role === 'PHARMACY_OWNER') {
      const liveStatus = await getLivePharmacyStatus(session.userId, session.verificationStatus);
      const target =
        liveStatus === 'APPROVED'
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
        if (session.role === 'PHARMACY_OWNER') {
          const liveStatus = await getLivePharmacyStatus(session.userId, session.verificationStatus);
          const redirectTarget =
            liveStatus === 'APPROVED'
              ? '/dashboard/pharmacy'
              : '/dashboard/pharmacy/pending-approval';
          return NextResponse.redirect(new URL(redirectTarget, request.url));
        }
        return NextResponse.redirect(new URL('/dashboard/customer', request.url));
      }
    }

    // 2.2. Proteção de Rotas de Farmácia (/dashboard/pharmacy/*)
    if (pathname.startsWith('/dashboard/pharmacy')) {
      // Bloquear clientes comuns
      if (session.role === 'CUSTOMER') {
        return NextResponse.redirect(new URL('/dashboard/customer', request.url));
      }

      // Regra de Verificação Regulatória MINSA (verifica estado vivo na BD):
      const liveStatus =
        session.role === 'PHARMACY_OWNER'
          ? await getLivePharmacyStatus(session.userId, session.verificationStatus)
          : 'APPROVED';
      const isApproved = liveStatus === 'APPROVED' || session.role === 'ADMIN';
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
        const liveStatus = await getLivePharmacyStatus(session.userId, session.verificationStatus);
        const target =
          liveStatus === 'APPROVED'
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
    '/testing/:path*',
    '/orders/:path*',
    '/orders',
    '/cart',
    '/cart/success',
  ],
};
