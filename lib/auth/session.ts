// ==============================================================================
// CasaFarma - Gestor de Sessão e Cookies HTTP-Only
// ==============================================================================

import { cache } from 'react';
import { cookies } from 'next/headers';
import { COOKIE_SESSION_NAME } from './constants';
import { signSessionToken, verifySessionToken, SessionPayload } from './crypto';
import { db } from '@/lib/db';

const SEVEN_DAYS_SECONDS = 7 * 24 * 60 * 60;

/**
 * Cria a sessão e injeta o cookie HTTP-Only seguro.
 * A versão de sessão é lida da base de dados para que qualquer incremento
 * (alteração de palavra-passe, revogação) invalide tokens antigos.
 */
export async function createSession(payload: Omit<SessionPayload, 'exp' | 'iat' | 'sessionVersion'>): Promise<string> {
  const user = await db.user.findById(payload.userId);
  if (!user || !user.isActive) {
    throw new Error('Não é possível criar sessão para uma conta inexistente ou inativa.');
  }

  const token = await signSessionToken(
    {
      ...payload,
      sessionVersion: user.sessionVersion ?? 0,
    },
    SEVEN_DAYS_SECONDS
  );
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
 * Recupera e valida a sessão atual a partir dos cookies da requisição.
 *
 * Além da assinatura e expiração do token, confirma na base de dados que a
 * conta continua ativa e que a versão de sessão não foi revogada. O resultado
 * é memoizado por pedido para não repetir a consulta em cada componente.
 */
export const getCurrentSession = cache(async (): Promise<SessionPayload | null> => {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(COOKIE_SESSION_NAME);

  if (!sessionCookie?.value) {
    return null;
  }

  const payload = await verifySessionToken(sessionCookie.value);
  if (!payload) {
    return null;
  }

  const user = await db.user.findById(payload.userId);
  if (!user || !user.isActive) {
    return null;
  }

  // Token de uma versão anterior (palavra-passe alterada, sessões revogadas)
  // ou papel alterado: obriga a novo login.
  if ((user.sessionVersion ?? 0) !== payload.sessionVersion || user.role !== payload.role) {
    return null;
  }

  // Devolve os dados mais recentes da conta, mantendo os campos de autorização.
  return {
    ...payload,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    role: user.role,
  };
});

/**
 * Destrói o cookie de sessão (Logout)
 */
export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_SESSION_NAME);
}
