'use server';

// ==============================================================================
// CasaFarma - Server Actions de Perfil do Utente
// Edição de dados pessoais com validação de sessão e de formato angolano.
// ==============================================================================

import { revalidatePath } from 'next/cache';
import { createSession, getCurrentSession } from '@/lib/auth/session';
import { normalizeAngolaPhone, validateAngolaNIF } from '@/lib/auth/validators';
import { db } from '@/lib/db';

export interface ProfileActionResponse {
  success: boolean;
  message?: string;
  errors?: string[];
}

/**
 * Atualiza nome completo, telefone e NIF do utente autenticado.
 * O e-mail é imutável nesta versão (exigiria verificação de novo endereço).
 */
export async function updateCustomerProfileAction(
  formData: FormData
): Promise<ProfileActionResponse> {
  const session = await getCurrentSession();
  if (!session || session.role !== 'CUSTOMER') {
    return { success: false, message: 'Sessão inválida. Inicie sessão novamente.' };
  }

  const fullName = String(formData.get('fullName') ?? '').trim();
  const rawPhone = String(formData.get('phone') ?? '').trim();
  const rawNif = String(formData.get('nif') ?? '').trim();

  const errors: string[] = [];

  if (fullName.length < 3) {
    errors.push('Indique o nome completo com pelo menos 3 caracteres.');
  }
  if (fullName.length > 120) {
    errors.push('O nome completo não pode exceder 120 caracteres.');
  }

  const phone = normalizeAngolaPhone(rawPhone);
  if (!phone.isValid) {
    errors.push(phone.error || 'Telefone inválido.');
  }

  let nif: string | undefined;
  if (rawNif) {
    const nifCheck = validateAngolaNIF(rawNif);
    if (!nifCheck.isValid) {
      errors.push(nifCheck.error || 'NIF inválido.');
    } else {
      nif = rawNif.replace(/\D/g, '');
    }
  }

  if (errors.length > 0) {
    return { success: false, message: errors[0], errors };
  }

  const updated = await db.user.update(session.userId, {
    fullName,
    phone: phone.normalized,
    nif,
  });

  if (!updated) {
    return { success: false, message: 'Não foi possível atualizar o perfil.' };
  }

  // Reemite a sessão para que a navbar e o painel mostrem os dados novos
  // sem exigir novo login.
  await createSession({
    userId: updated.id,
    email: updated.email,
    fullName: updated.fullName,
    role: updated.role,
    phone: updated.phone,
  });

  revalidatePath('/dashboard/customer');
  revalidatePath('/dashboard/customer/profile');
  revalidatePath('/orders');
  revalidatePath('/marketplace');
  revalidatePath('/cart');

  return { success: true, message: 'Perfil atualizado com sucesso.' };
}
