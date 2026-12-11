'use server';

// ==============================================================================
// CasaFarma - Ações de Segurança da Conta
// Alteração de palavra-passe e revogação de sessões, com validação da sessão
// atual e registo de auditoria.
// ==============================================================================

import { createSession, getCurrentSession } from '@/lib/auth/session';
import { hashPassword, verifyPassword } from '@/lib/auth/crypto';
import { validatePasswordStrength } from '@/lib/auth/validators';
import { writeAuditLog } from '@/lib/audit';
import { db } from '@/lib/db';
import {
  consumeRateLimit,
  rateLimitKey,
  resetRateLimit,
  RATE_LIMITS,
} from '@/lib/security/rateLimit';

export interface SecurityActionResponse {
  success: boolean;
  message?: string;
  errors?: string[];
  code?: 'RATE_LIMITED';
  retryAfterSeconds?: number;
}

async function checkPasswordRateLimit(userId: string): Promise<SecurityActionResponse | null> {
  const rate = await consumeRateLimit(
    rateLimitKey('security:password:user', userId),
    RATE_LIMITS.passwordChangeUser
  );
  if (rate.allowed) return null;

  const minutes = Math.max(1, Math.ceil(rate.retryAfterSeconds / 60));
  return {
    success: false,
    code: 'RATE_LIMITED',
    retryAfterSeconds: rate.retryAfterSeconds,
    message: `Demasiadas tentativas. Tente novamente em ${minutes} minuto(s).`,
  };
}

/**
 * Altera a palavra-passe do utilizador autenticado.
 * Incrementa a versão de sessão (revoga os restantes dispositivos) e reemite
 * a sessão atual para manter este dispositivo ligado.
 */
export async function changePasswordAction(formData: FormData): Promise<SecurityActionResponse> {
  const session = await getCurrentSession();
  if (!session) {
    return { success: false, message: 'Sessão expirada. Inicie sessão novamente.' };
  }

  const limited = await checkPasswordRateLimit(session.userId);
  if (limited) return limited;

  const currentPassword = String(formData.get('currentPassword') ?? '');
  const newPassword = String(formData.get('newPassword') ?? '');
  const confirmPassword = String(formData.get('confirmPassword') ?? '');

  if (!currentPassword || !newPassword || !confirmPassword) {
    return { success: false, message: 'Preencha todos os campos de palavra-passe.' };
  }

  if (newPassword !== confirmPassword) {
    return { success: false, message: 'A nova palavra-passe e a confirmação não coincidem.' };
  }

  const strength = validatePasswordStrength(newPassword);
  if (!strength.isValid) {
    return { success: false, message: strength.error || 'A nova palavra-passe é demasiado fraca.' };
  }

  const user = await db.user.findById(session.userId);
  if (!user || !user.isActive) {
    return { success: false, message: 'Conta inexistente ou desativada.' };
  }

  const isCurrentValid = await verifyPassword(currentPassword, user.passwordHash);
  if (!isCurrentValid) {
    return { success: false, message: 'A palavra-passe atual está incorreta.' };
  }

  if (await verifyPassword(newPassword, user.passwordHash)) {
    return { success: false, message: 'A nova palavra-passe tem de ser diferente da atual.' };
  }

  const updated = await db.user.changePassword(user.id, await hashPassword(newPassword));
  if (!updated) {
    return { success: false, message: 'Não foi possível alterar a palavra-passe.' };
  }

  // Reemite a sessão com a nova versão; os outros dispositivos ficam inválidos.
  await createSession({
    userId: updated.id,
    email: updated.email,
    fullName: updated.fullName,
    role: updated.role,
    phone: updated.phone,
    pharmacyId: session.pharmacyId,
    tradeName: session.tradeName,
    verificationStatus: session.verificationStatus,
  });

  await resetRateLimit(rateLimitKey('security:password:user', user.id));

  await writeAuditLog({
    actorId: user.id,
    actorRole: user.role,
    action: 'PASSWORD_CHANGED',
    entityType: 'User',
    entityId: user.id,
    metadata: { revokedOtherSessions: true },
  });

  return {
    success: true,
    message: 'Palavra-passe alterada. As outras sessões foram encerradas.',
  };
}

/**
 * Revoga todas as sessões emitidas, reemitindo apenas a sessão atual.
 * Útil quando o utilizador suspeita de acesso indevido à conta.
 */
export async function revokeOtherSessionsAction(): Promise<SecurityActionResponse> {
  const session = await getCurrentSession();
  if (!session) {
    return { success: false, message: 'Sessão expirada. Inicie sessão novamente.' };
  }

  const user = await db.user.findById(session.userId);
  if (!user || !user.isActive) {
    return { success: false, message: 'Conta inexistente ou desativada.' };
  }

  const version = await db.user.revokeSessions(user.id);
  if (version === null) {
    return { success: false, message: 'Não foi possível revogar as sessões.' };
  }

  await createSession({
    userId: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    phone: user.phone,
    pharmacyId: session.pharmacyId,
    tradeName: session.tradeName,
    verificationStatus: session.verificationStatus,
  });

  await writeAuditLog({
    actorId: user.id,
    actorRole: user.role,
    action: 'SESSIONS_REVOKED',
    entityType: 'User',
    entityId: user.id,
    metadata: { newSessionVersion: version },
  });

  return {
    success: true,
    message: 'Todas as outras sessões foram encerradas. Este dispositivo mantém-se ligado.',
  };
}
