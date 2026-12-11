'use server';

// ==============================================================================
// CasaFarma - Server Actions de Perfil, Preferências e Livro de Endereços
// Edição de dados pessoais, opt-in de notificações e moradas do utente.
// ==============================================================================

import { revalidatePath } from 'next/cache';
import { ANGOLA_PROVINCES } from '@/lib/auth/constants';
import { createSession, getCurrentSession } from '@/lib/auth/session';
import { normalizeAngolaPhone, validateAngolaNIF } from '@/lib/auth/validators';
import { db, type DbAddress } from '@/lib/db';

export interface ProfileActionResponse {
  success: boolean;
  message?: string;
  errors?: string[];
}

export interface AddressActionResponse {
  success: boolean;
  message?: string;
  errors?: string[];
  addresses?: DbAddress[];
  address?: DbAddress;
}

function revalidateCustomerProfileRoutes() {
  revalidatePath('/dashboard/customer');
  revalidatePath('/dashboard/customer/profile');
  revalidatePath('/dashboard/customer/addresses');
  revalidatePath('/orders');
  revalidatePath('/marketplace');
  revalidatePath('/cart');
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

  revalidateCustomerProfileRoutes();

  return { success: true, message: 'Perfil atualizado com sucesso.' };
}

/**
 * Atualiza as preferências de notificação (opt-in por SMS e WhatsApp) do utente.
 */
export async function updateNotificationPreferencesAction(
  formData: FormData
): Promise<ProfileActionResponse> {
  const session = await getCurrentSession();
  if (!session || session.role !== 'CUSTOMER') {
    return { success: false, message: 'Sessão inválida. Inicie sessão novamente.' };
  }

  const notifySms = formData.get('notifySms') === 'true';
  const notifyWhatsapp = formData.get('notifyWhatsapp') === 'true';

  const updated = await db.user.update(session.userId, {
    notifySms,
    notifyWhatsapp,
  });

  if (!updated) {
    return { success: false, message: 'Não foi possível guardar as preferências.' };
  }

  revalidateCustomerProfileRoutes();

  return {
    success: true,
    message: 'Preferências de notificação atualizadas com sucesso.',
  };
}

interface ParsedAddressInput {
  label?: string;
  province: string;
  municipality: string;
  districtOrBairro: string;
  street: string;
  buildingNumber?: string;
  referencePoint: string;
  isDefault: boolean;
}

function parseAndValidateAddress(formData: FormData): {
  data?: ParsedAddressInput;
  errors: string[];
} {
  const label = String(formData.get('label') ?? '').trim();
  const province = String(formData.get('province') ?? '').trim();
  const municipality = String(formData.get('municipality') ?? '').trim();
  const districtOrBairro = String(formData.get('districtOrBairro') ?? '').trim();
  const street = String(formData.get('street') ?? '').trim();
  const buildingNumber = String(formData.get('buildingNumber') ?? '').trim();
  const referencePoint = String(formData.get('referencePoint') ?? '').trim();
  const isDefault = formData.get('isDefault') === 'true';

  const errors: string[] = [];

  if (label.length > 40) {
    errors.push('A etiqueta da morada não pode exceder 40 caracteres.');
  }
  if (!ANGOLA_PROVINCES.includes(province as (typeof ANGOLA_PROVINCES)[number])) {
    errors.push('Selecione uma província angolana válida.');
  }
  if (municipality.length < 2 || municipality.length > 80) {
    errors.push('Indique o município ou zona (2 a 80 caracteres).');
  }
  if (districtOrBairro.length < 2 || districtOrBairro.length > 80) {
    errors.push('Indique o bairro ou distrito urbano (2 a 80 caracteres).');
  }
  if (street.length < 4 || street.length > 160) {
    errors.push('Indique a rua ou morada completa (4 a 160 caracteres).');
  }
  if (buildingNumber.length > 40) {
    errors.push('O número do edifício/apartamento não pode exceder 40 caracteres.');
  }
  if (referencePoint.length < 3 || referencePoint.length > 160) {
    errors.push('Indique um ponto de referência (3 a 160 caracteres).');
  }

  if (errors.length > 0) {
    return { errors };
  }

  return {
    errors: [],
    data: {
      label: label || undefined,
      province,
      municipality,
      districtOrBairro,
      street,
      buildingNumber: buildingNumber || undefined,
      referencePoint,
      isDefault,
    },
  };
}

export async function createAddressAction(
  formData: FormData
): Promise<AddressActionResponse> {
  const session = await getCurrentSession();
  if (!session || session.role !== 'CUSTOMER') {
    return { success: false, message: 'Sessão inválida. Inicie sessão novamente.' };
  }

  const parsed = parseAndValidateAddress(formData);
  if (!parsed.data) {
    return { success: false, message: parsed.errors[0], errors: parsed.errors };
  }

  const address = await db.address.create({
    userId: session.userId,
    ...parsed.data,
  });

  const addresses = await db.address.listByUser(session.userId);
  revalidateCustomerProfileRoutes();

  return {
    success: true,
    message: 'Morada adicionada ao livro de endereços.',
    address,
    addresses,
  };
}

export async function updateAddressAction(
  addressId: string,
  formData: FormData
): Promise<AddressActionResponse> {
  const session = await getCurrentSession();
  if (!session || session.role !== 'CUSTOMER') {
    return { success: false, message: 'Sessão inválida. Inicie sessão novamente.' };
  }

  const parsed = parseAndValidateAddress(formData);
  if (!parsed.data) {
    return { success: false, message: parsed.errors[0], errors: parsed.errors };
  }

  const updated = await db.address.update(addressId, session.userId, parsed.data);
  if (!updated) {
    return { success: false, message: 'Morada não encontrada.' };
  }

  const addresses = await db.address.listByUser(session.userId);
  revalidateCustomerProfileRoutes();

  return {
    success: true,
    message: 'Morada atualizada com sucesso.',
    address: updated,
    addresses,
  };
}

export async function setDefaultAddressAction(
  addressId: string
): Promise<AddressActionResponse> {
  const session = await getCurrentSession();
  if (!session || session.role !== 'CUSTOMER') {
    return { success: false, message: 'Sessão inválida. Inicie sessão novamente.' };
  }

  const updated = await db.address.setDefault(addressId, session.userId);
  if (!updated) {
    return { success: false, message: 'Morada não encontrada.' };
  }

  const addresses = await db.address.listByUser(session.userId);
  revalidateCustomerProfileRoutes();

  return {
    success: true,
    message: 'Morada predefinida atualizada.',
    address: updated,
    addresses,
  };
}

export async function deleteAddressAction(
  addressId: string
): Promise<AddressActionResponse> {
  const session = await getCurrentSession();
  if (!session || session.role !== 'CUSTOMER') {
    return { success: false, message: 'Sessão inválida. Inicie sessão novamente.' };
  }

  const deleted = await db.address.delete(addressId, session.userId);
  if (!deleted) {
    return { success: false, message: 'Morada não encontrada.' };
  }

  const addresses = await db.address.listByUser(session.userId);
  revalidateCustomerProfileRoutes();

  return {
    success: true,
    message: 'Morada removida do livro de endereços.',
    addresses,
  };
}
