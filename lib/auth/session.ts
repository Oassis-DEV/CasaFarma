// ==============================================================================
// CasaFarma - Gestor de Sessão e Cookies HTTP-Only
// ==============================================================================

import { cookies } from 'next/headers';
import { COOKIE_SESSION_NAME } from './constants';
import { signSessionToken, verifySessionToken, SessionPayload } from './crypto';

const SEVEN_DAYS_SECONDS = 7 * 24 * 60 * 60;

/**
 * Cria a sessão e injeta o cookie HTTP-Only seguro
 */
export async function createSession(payload: Omit<SessionPayload, 'exp' | 'iat'>): Promise<string> {
  const token = await signSessionToken(payload, SEVEN_DAYS_SECONDS);
  const cookieStore = await cookies();

  cookieStore.set(COOKIE_SESSION_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: SEVEN_DAYS_SECONDS,
    path: '/',
  });

  return token;
}

/**
 * Recupera e valida a sessão atual a partir dos cookies da requisição
 */
export async function getCurrentSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(COOKIE_SESSION_NAME);

  if (!sessionCookie?.value) {
    return null;
  }

  return await verifySessionToken(sessionCookie.value);
}

/**
 * Destrói o cookie de sessão (Logout)
 */
export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_SESSION_NAME);
}

