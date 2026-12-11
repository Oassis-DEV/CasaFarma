'use server';

// ==============================================================================
// CasaFarma - Server Actions de Autenticação e RBAC
// ==============================================================================

import { db } from '@/lib/db';
import { hashPassword, verifyPassword } from '@/lib/auth/crypto';
import { createSession, destroySession, getCurrentSession } from '@/lib/auth/session';
import {
  normalizeAngolaPhone,
  validateAngolaNIF,
  validatePasswordStrength,
  validatePharmacyRegistration,
} from '@/lib/auth/validators';
import { DEFAULT_AUTHORIZED_ADMINS } from '@/lib/auth/constants';
import { writeAuditLog } from '@/lib/audit';
import { TERMS_VERSION } from '@/lib/legal';
import {
  clientIpFromHeaders,
  consumeRateLimit,
  rateLimitKey,
  resetRateLimit,
  RATE_LIMITS,
} from '@/lib/security/rateLimit';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';

export interface ActionResponse {
  success: boolean;
  message?: string;
  redirectUrl?: string;
  errors?: string[];
  code?: 'RATE_LIMITED';
  retryAfterSeconds?: number;
}

function rateLimitedResponse(retryAfterSeconds: number): ActionResponse {
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
  return {
    success: false,
    code: 'RATE_LIMITED',
    retryAfterSeconds,
    message: `Demasiadas tentativas. Tente novamente em ${minutes} minuto(s).`,
  };
}

async function getClientIp(): Promise<string> {
  const requestHeaders = await headers();
  return clientIpFromHeaders((name) => requestHeaders.get(name));
}

async function checkLoginRateLimit(
  scope: string,
  identifier: string
): Promise<ActionResponse | null> {
  const ipResult = await consumeRateLimit(
    rateLimitKey(`${scope}:ip`, await getClientIp()),
    RATE_LIMITS.loginIp
  );
  if (!ipResult.allowed) {
    return rateLimitedResponse(ipResult.retryAfterSeconds);
  }

  const identifierResult = await consumeRateLimit(
    rateLimitKey(`${scope}:id`, identifier),
    RATE_LIMITS.loginIdentifier
  );
  if (!identifierResult.allowed) {
    return rateLimitedResponse(identifierResult.retryAfterSeconds);
  }

  return null;
}

async function clearLoginIdentifierLimit(scope: string, identifier: string): Promise<void> {
  await resetRateLimit(rateLimitKey(`${scope}:id`, identifier));
}

async function checkRegisterRateLimit(): Promise<ActionResponse | null> {
  const result = await consumeRateLimit(
    rateLimitKey('auth:register:ip', await getClientIp()),
    RATE_LIMITS.registerIp
  );
  return result.allowed ? null : rateLimitedResponse(result.retryAfterSeconds);
}

/**
 * 1. Login de Utente Comum (Customer)
 * Permite autenticação por E-mail ou Número de Telefone (+244)
 */
export async function loginCustomerAction(formData: FormData): Promise<ActionResponse> {
  const identifier = (formData.get('identifier') as string)?.trim();
  const password = formData.get('password') as string;

  if (!identifier || !password) {
    return { success: false, message: 'Informe o e-mail ou número de telefone e a senha.' };
  }

  const limited = await checkLoginRateLimit('auth:customer-login', identifier);
  if (limited) return limited;

  const user = await db.user.findByEmailOrPhone(identifier);
  if (!user) {
    return { success: false, message: 'Credenciais inválidas. Verifique os dados informados.' };
  }

  // Verificar se a senha confere
  const isPasswordValid = await verifyPassword(password, user.passwordHash);
  if (!isPasswordValid) {
    return { success: false, message: 'Credenciais inválidas. Verifique os dados informados.' };
  }

  // Prevenir acesso indevido se a conta estiver desativada
  if (!user.isActive) {
    return { success: false, message: 'Esta conta de utilizador encontra-se desativada. Contacte o suporte.' };
  }

  // Criar sessão segura HTTP-Only
  await clearLoginIdentifierLimit('auth:customer-login', identifier);
  await createSession({
    userId: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    role: user.role,
  });

  // Redirecionamento inteligente baseado no papel
  if (user.role === 'ADMIN') {
    return { success: true, redirectUrl: '/dashboard/admin' };
  }
  if (user.role === 'PHARMACY_OWNER') {
    const profile = await db.pharmacyProfile.findByUserId(user.id);
    const target = profile?.statusVerificacao === 'APPROVED' ? '/dashboard/pharmacy' : '/dashboard/pharmacy/pending-approval';
    return { success: true, redirectUrl: target };
  }

  return { success: true, redirectUrl: '/dashboard/customer' };
}

/**
 * 2. Registo de Utente Comum (Customer)
 */
export async function registerCustomerAction(formData: FormData): Promise<ActionResponse> {
  const fullName = (formData.get('fullName') as string)?.trim();
  const email = (formData.get('email') as string)?.trim().toLowerCase();
  const rawPhone = (formData.get('phone') as string)?.trim();
  const password = formData.get('password') as string;
  const nif = (formData.get('nif') as string)?.trim();

  if (!fullName || !email || !rawPhone || !password) {
    return { success: false, message: 'Preencha todos os campos obrigatórios.' };
  }

  if (formData.get('termsAccepted') !== 'true') {
    return {
      success: false,
      message: 'É necessário aceitar os Termos e Condições e a Política de Privacidade.',
    };
  }

  const limited = await checkRegisterRateLimit();
  if (limited) return limited;

  // Validação de telefone angolano
  const phoneValidation = normalizeAngolaPhone(rawPhone);
  if (!phoneValidation.isValid) {
    return { success: false, message: phoneValidation.error };
  }

  // Validação de senha
  const passValidation = validatePasswordStrength(password);
  if (!passValidation.isValid) {
    return { success: false, message: passValidation.error };
  }

  // Validação opcional de NIF
  if (nif) {
    const nifVal = validateAngolaNIF(nif);
    if (!nifVal.isValid) {
      return { success: false, message: nifVal.error };
    }
  }

  // Verificar duplicidade de e-mail ou telefone
  const existingUser = await db.user.findByEmailOrPhone(email);
  if (existingUser) {
    return { success: false, message: 'Já existe uma conta associada a este endereço de e-mail ou telefone.' };
  }

  const existingPhone = await db.user.findByEmailOrPhone(phoneValidation.normalized);
  if (existingPhone) {
    return { success: false, message: 'Já existe uma conta associada a este número de telefone.' };
  }

  const passwordHash = await hashPassword(password);
  const newUser = await db.user.create({
    email,
    passwordHash,
    fullName,
    phone: phoneValidation.normalized,
    nif: nif || undefined,
    role: 'CUSTOMER',
    isActive: true,
    termsAcceptedAt: new Date(),
    termsVersion: TERMS_VERSION,
  });

  await createSession({
    userId: newUser.id,
    email: newUser.email,
    fullName: newUser.fullName,
    phone: newUser.phone,
    role: 'CUSTOMER',
  });

  return { success: true, redirectUrl: '/dashboard/customer' };
}

/**
 * 3. Registo de Farmácia / Distribuidor Credenciado
 * Enforça campos regulatórios do MINSA/ARMED e define statusVerificacao = 'PENDING'
 */
export async function registerPharmacyAction(formData: FormData): Promise<ActionResponse> {
  const data = {
    fullName: (formData.get('fullName') as string)?.trim() || '',
    email: (formData.get('email') as string)?.trim().toLowerCase() || '',
    phone: (formData.get('phone') as string)?.trim() || '',
    password: (formData.get('password') as string) || '',
    tradeName: (formData.get('tradeName') as string)?.trim() || '',
    legalName: (formData.get('legalName') as string)?.trim() || '',
    nif: (formData.get('nif') as string)?.trim() || '',
    alvaraComercialNumber: (formData.get('alvaraComercialNumber') as string)?.trim() || '',
    alvaraComercialUrl: (formData.get('alvaraComercialUrl') as string)?.trim() || '',
    licencaMinsaNumber: (formData.get('licencaMinsaNumber') as string)?.trim() || '',
    licencaMinsaUrl: (formData.get('licencaMinsaUrl') as string)?.trim() || '',
    responsavelTecnico: (formData.get('responsavelTecnico') as string)?.trim() || '',
    carteiraProfissional: (formData.get('carteiraProfissional') as string)?.trim() || '',
    province: (formData.get('province') as string)?.trim() || '',
    municipality: (formData.get('municipality') as string)?.trim() || '',
    districtOrBairro: (formData.get('districtOrBairro') as string)?.trim() || '',
    street: (formData.get('street') as string)?.trim() || '',
    referencePoint: (formData.get('referencePoint') as string)?.trim() || '',
  };

  // Validação estrita de todos os requisitos regulatórios
  if (formData.get('termsAccepted') !== 'true') {
    return {
      success: false,
      message: 'É necessário aceitar os Termos e Condições e a Política de Privacidade.',
    };
  }

  const limited = await checkRegisterRateLimit();
  if (limited) return limited;

  const validation = validatePharmacyRegistration(data);
  if (!validation.isValid) {
    return {
      success: false,
      message: 'Erros na documentação e dados regulatórios da farmácia.',
      errors: validation.errors,
    };
  }

  // Verificar se o NIF já se encontra cadastrado
  const existingNif = await db.pharmacyProfile.findByNif(data.nif);
  if (existingNif) {
    return { success: false, message: 'Já existe uma farmácia registrada com este NIF empresarial em Angola.' };
  }

  // Verificar se o e-mail ou telefone já existem
  const phoneNormalized = normalizeAngolaPhone(data.phone).normalized;
  const existingUser = await db.user.findByEmailOrPhone(data.email);
  if (existingUser) {
    return { success: false, message: 'Já existe uma conta associada a este e-mail corporativo.' };
  }

  const passwordHash = await hashPassword(data.password);

  // 1. Cria utilizador com perfil PHARMACY_OWNER
  const newUser = await db.user.create({
    email: data.email,
    passwordHash,
    fullName: data.fullName,
    phone: phoneNormalized,
    nif: data.nif,
    role: 'PHARMACY_OWNER',
    isActive: true,
    termsAcceptedAt: new Date(),
    termsVersion: TERMS_VERSION,
  });

  // 2. Cria perfil regulatório da farmácia com STATUS OBRIGATORIAMENTE PENDING
  const profile = await db.pharmacyProfile.create({
    userId: newUser.id,
    tradeName: data.tradeName,
    legalName: data.legalName,
    nif: data.nif,
    alvaraComercialNumber: data.alvaraComercialNumber,
    alvaraComercialUrl: data.alvaraComercialUrl,
    licencaMinsaNumber: data.licencaMinsaNumber,
    licencaMinsaUrl: data.licencaMinsaUrl,
    responsavelTecnico: data.responsavelTecnico,
    carteiraProfissional: data.carteiraProfissional,
    statusVerificacao: 'PENDING', // OBRIGATÓRIO: impede vendas imediatas
    province: data.province,
    municipality: data.municipality,
    districtOrBairro: data.districtOrBairro,
    street: data.street,
    referencePoint: data.referencePoint,
    contactPhone: phoneNormalized,
    contactEmail: data.email,
    isOpen: false, // Fechada até homologação
  });

  // 3. Cria sessão já com o status PENDING gravado
  await createSession({
    userId: newUser.id,
    email: newUser.email,
    fullName: newUser.fullName,
    phone: newUser.phone,
    role: 'PHARMACY_OWNER',
    pharmacyId: profile.id,
    tradeName: profile.tradeName,
    verificationStatus: 'PENDING',
  });

  return {
    success: true,
    redirectUrl: '/dashboard/pharmacy/pending-approval',
    message: 'Registo submetido com sucesso. A documentação seguiu para homologação pelo MINSA/Administração.',
  };
}

/**
 * 4. Login de Farmácia / Distribuidor
 */
export async function loginPharmacyAction(formData: FormData): Promise<ActionResponse> {
  const email = (formData.get('email') as string)?.trim().toLowerCase();
  const password = formData.get('password') as string;

  if (!email || !password) {
    return { success: false, message: 'Informe o e-mail institucional e a senha da farmácia.' };
  }

  const limited = await checkLoginRateLimit('auth:pharmacy-login', email);
  if (limited) return limited;

  const user = await db.user.findByEmailOrPhone(email);
  if (!user || user.role !== 'PHARMACY_OWNER') {
    return { success: false, message: 'Credenciais de farmácia inválidas ou não cadastradas.' };
  }

  const isPasswordValid = await verifyPassword(password, user.passwordHash);
  if (!isPasswordValid) {
    return { success: false, message: 'Credenciais de farmácia inválidas.' };
  }

  if (!user.isActive) {
    return { success: false, message: 'Esta conta de farmácia encontra-se desativada. Contacte o suporte.' };
  }

  const profile = await db.pharmacyProfile.findByUserId(user.id);
  if (!profile) {
    return { success: false, message: 'Perfil da farmácia não encontrado. Contacte o suporte técnico.' };
  }

  await clearLoginIdentifierLimit('auth:pharmacy-login', email);
  await createSession({
    userId: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    role: 'PHARMACY_OWNER',
    pharmacyId: profile.id,
    tradeName: profile.tradeName,
    verificationStatus: profile.statusVerificacao,
  });

  // Se aprovada, vai ao dashboard operacional; senão, para a tela de aviso de auditoria
  const redirectTarget =
    profile.statusVerificacao === 'APPROVED'
      ? '/dashboard/pharmacy'
      : '/dashboard/pharmacy/pending-approval';

  return { success: true, redirectUrl: redirectTarget };
}

/**
 * 5. Login de Administrador (Auditor MINSA / CasaFarma)
 * Acesso com restrição de e-mails autorizados e validação de credencial de alto privilégio
 */
export async function loginAdminAction(formData: FormData): Promise<ActionResponse> {
  const email = (formData.get('email') as string)?.trim().toLowerCase();
  const password = formData.get('password') as string;

  if (!email || !password) {
    return { success: false, message: 'Informe as credenciais administrativas.' };
  }

  const limited = await checkLoginRateLimit('auth:admin-login', email);
  if (limited) return limited;

  // Verificação de Lista Branca de E-mails Autorizados
  const isAuthorizedEmail = DEFAULT_AUTHORIZED_ADMINS.includes(email);
  const user = await db.user.findByEmailOrPhone(email);

  if (!user || user.role !== 'ADMIN' || !isAuthorizedEmail) {
    await writeAuditLog({
      actorId: user?.id ?? null,
      actorRole: user?.role ?? null,
      action: 'ADMIN_LOGIN_DENIED',
      entityType: 'User',
      entityId: user?.id ?? null,
      metadata: { attemptedEmail: email, reason: 'UNAUTHORIZED_ADMIN_EMAIL' },
    });
    return {
      success: false,
      message: 'Acesso restrito negado. Este incidente de tentativa de acesso administrativo não autorizado é auditado.',
    };
  }

  const isPasswordValid = await verifyPassword(password, user.passwordHash);
  if (!isPasswordValid) {
    await writeAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: 'ADMIN_LOGIN_DENIED',
      entityType: 'User',
      entityId: user.id,
      metadata: { attemptedEmail: email, reason: 'INVALID_PASSWORD' },
    });
    return { success: false, message: 'Credenciais administrativas incorretas.' };
  }

  if (!user.isActive) {
    await writeAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: 'ADMIN_LOGIN_DENIED',
      entityType: 'User',
      entityId: user.id,
      metadata: { attemptedEmail: email, reason: 'INACTIVE_ACCOUNT' },
    });
    return { success: false, message: 'Esta conta administrativa encontra-se desativada.' };
  }

  await clearLoginIdentifierLimit('auth:admin-login', email);
  await createSession({
    userId: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    role: 'ADMIN',
  });

  return { success: true, redirectUrl: '/dashboard/admin' };
}

/**
 * 6. Ação Administrativa: Aprovar Farmácia
 */
export async function approvePharmacyAction(pharmacyId: string): Promise<ActionResponse> {
  const session = await getCurrentSession();
  if (!session || session.role !== 'ADMIN') {
    return { success: false, message: 'Permissão negada. Apenas administradores podem homologar farmácias.' };
  }

  const updated = await db.pharmacyProfile.updateStatus(pharmacyId, 'APPROVED', session.userId);
  if (!updated) {
    return { success: false, message: 'Farmácia não encontrada.' };
  }

  await writeAuditLog({
    actorId: session.userId,
    actorRole: session.role,
    action: 'PHARMACY_APPROVED',
    entityType: 'PharmacyProfile',
    entityId: updated.id,
    metadata: { tradeName: updated.tradeName, province: updated.province },
  });

  revalidatePath('/dashboard/admin');
  return { success: true, message: `Farmácia "${updated.tradeName}" aprovada com sucesso para operar no CasaFarma.` };
}

/**
 * 7. Ação Administrativa: Rejeitar Farmácia
 */
export async function rejectPharmacyAction(pharmacyId: string, reason: string): Promise<ActionResponse> {
  const session = await getCurrentSession();
  if (!session || session.role !== 'ADMIN') {
    return { success: false, message: 'Permissão negada.' };
  }

  if (!reason.trim()) {
    return { success: false, message: 'É obrigatório indicar o motivo fundamentado da recusa/suspensão.' };
  }

  const updated = await db.pharmacyProfile.updateStatus(pharmacyId, 'REJECTED', session.userId, reason);
  if (!updated) {
    return { success: false, message: 'Farmácia não encontrada.' };
  }

  await writeAuditLog({
    actorId: session.userId,
    actorRole: session.role,
    action: 'PHARMACY_REJECTED',
    entityType: 'PharmacyProfile',
    entityId: updated.id,
    metadata: { tradeName: updated.tradeName, reason },
  });

  revalidatePath('/dashboard/admin');
  return { success: true, message: `Farmácia "${updated.tradeName}" recusada. O proprietário foi notificado.` };
}

/**
 * 7.1. Ação Administrativa: Suspender Farmácia Previamente Aprovada
 */
export async function suspendPharmacyAction(pharmacyId: string, reason: string): Promise<ActionResponse> {
  const session = await getCurrentSession();
  if (!session || session.role !== 'ADMIN') {
    return { success: false, message: 'Permissão negada.' };
  }

  if (!reason.trim()) {
    return { success: false, message: 'É obrigatório indicar o motivo da suspensão cautelar.' };
  }

  const updated = await db.pharmacyProfile.updateStatus(pharmacyId, 'SUSPENDED', session.userId, reason);
  if (!updated) {
    return { success: false, message: 'Farmácia não encontrada.' };
  }

  await writeAuditLog({
    actorId: session.userId,
    actorRole: session.role,
    action: 'PHARMACY_SUSPENDED',
    entityType: 'PharmacyProfile',
    entityId: updated.id,
    metadata: { tradeName: updated.tradeName, reason },
  });

  revalidatePath('/dashboard/admin');
  return { success: true, message: `Farmácia "${updated.tradeName}" suspensa cautelarmente.` };
}

/**
 * 8. Terminar Sessão (Logout)
 */
export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect('/auth/login');
}

