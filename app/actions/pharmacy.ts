'use server';

// ==============================================================================
// CasaFarma - Server Actions de Gestão da Farmácia (Inventário & Encomendas)
// Cibersegurança: Validação estrita de sessão, status regulatório e propriedade (IDOR)
// ==============================================================================

import { db, PharmacyOrderStatus } from '@/lib/db';
import { getCurrentSession } from '@/lib/auth/session';
import { writeAuditLog } from '@/lib/audit';
import { revalidatePath } from 'next/cache';

export interface ActionResponse {
  success: boolean;
  message?: string;
  errors?: string[];
}

/**
 * Helper de segurança interna: valida a sessão e obtém o perfil da farmácia aprovada
 */
async function getAuthenticatedApprovedPharmacy() {
  const session = await getCurrentSession();
  if (!session || session.role !== 'PHARMACY_OWNER') {
    throw new Error('Sessão expirada ou não autorizada para farmácias.');
  }

  const profile = await db.pharmacyProfile.findByUserId(session.userId);
  if (!profile) {
    throw new Error('Perfil da farmácia não encontrado.');
  }

  if (profile.statusVerificacao !== 'APPROVED') {
    throw new Error('Acesso bloqueado: A farmácia ainda não foi homologada pelo MINSA/Administração.');
  }

  return { session, profile };
}

/**
 * 1. Criar Medicamento no Inventário
 */
export async function createProductAction(formData: FormData): Promise<ActionResponse> {
  try {
    const { profile } = await getAuthenticatedApprovedPharmacy();

    const name = (formData.get('name') as string)?.trim();
    const activeIngredient = (formData.get('activeIngredient') as string)?.trim();
    const dosage = (formData.get('dosage') as string)?.trim();
    const presentation = (formData.get('presentation') as string)?.trim();
    const category = (formData.get('category') as string)?.trim() || 'Medicamentos Gerais';
    const description = (formData.get('description') as string)?.trim() || '';
    const rawPrice = formData.get('price') as string;
    const rawStock = formData.get('stock') as string;
    const requiresPrescriptionRaw = formData.get('requiresPrescription');
    const requiresPrescription = requiresPrescriptionRaw === 'true' || requiresPrescriptionRaw === 'on' || requiresPrescriptionRaw === '1';

    // Validações
    if (!name || !activeIngredient || !dosage || !presentation) {
      return { success: false, message: 'Preencha o Nome Comercial, Princípio Ativo, Dosagem e Forma Farmacêutica.' };
    }

    const price = Math.round(Number(rawPrice) * 100) / 100;
    if (!Number.isFinite(price) || price <= 0) {
      return { success: false, message: 'O preço deve ser um valor numérico positivo em Kwanzas (AOA).' };
    }

    const stock = Number(rawStock);
    if (!Number.isInteger(stock) || stock < 0) {
      return { success: false, message: 'A quantidade em estoque deve ser um número inteiro maior ou igual a zero.' };
    }

    // Criar o produto vinculado à farmácia do usuário autenticado
    await db.product.create({
      pharmacyId: profile.id,
      name,
      activeIngredient,
      dosage,
      presentation,
      category,
      description,
      price,
      stock,
      requiresPrescription,
      imageUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600',
      isActive: true,
    });

    revalidatePath('/dashboard/pharmacy');
    return { success: true, message: `Medicamento "${name}" adicionado ao inventário com sucesso.` };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Erro interno ao criar medicamento.';
    return { success: false, message: msg };
  }
}

/**
 * 2. Atualizar Medicamento com Validação Estrita de Propriedade (Anti-IDOR)
 */
export async function updateProductAction(productId: string, formData: FormData): Promise<ActionResponse> {
  try {
    const { profile } = await getAuthenticatedApprovedPharmacy();

    // Validação de Propriedade: garante que a farmácia só altera o que é seu
    const existingProduct = await db.product.findById(productId);
    if (!existingProduct) {
      return { success: false, message: 'Medicamento não localizado no catálogo.' };
    }

    if (existingProduct.pharmacyId !== profile.id) {
      return {
        success: false,
        message: 'Incidente de segurança: Você não possui autorização para editar produtos de outros estabelecimentos.',
      };
    }

    const name = (formData.get('name') as string)?.trim();
    const activeIngredient = (formData.get('activeIngredient') as string)?.trim();
    const dosage = (formData.get('dosage') as string)?.trim();
    const presentation = (formData.get('presentation') as string)?.trim();
    const category = (formData.get('category') as string)?.trim() || existingProduct.category;
    const description = (formData.get('description') as string)?.trim() || existingProduct.description;
    const rawPrice = formData.get('price') as string;
    const rawStock = formData.get('stock') as string;
    const requiresPrescriptionRaw = formData.get('requiresPrescription');
    const requiresPrescription = requiresPrescriptionRaw === 'true' || requiresPrescriptionRaw === 'on' || requiresPrescriptionRaw === '1';

    if (!name || !activeIngredient || !dosage || !presentation) {
      return { success: false, message: 'Preencha todos os campos obrigatórios do medicamento.' };
    }

    const price = Math.round(Number(rawPrice) * 100) / 100;
    if (!Number.isFinite(price) || price <= 0) {
      return { success: false, message: 'Preço em Kwanzas inválido.' };
    }

    const stock = Number(rawStock);
    if (!Number.isInteger(stock) || stock < 0) {
      return { success: false, message: 'Estoque inválido.' };
    }

    await db.product.update(productId, {
      name,
      activeIngredient,
      dosage,
      presentation,
      category,
      description,
      price,
      stock,
      requiresPrescription,
    });

    revalidatePath('/dashboard/pharmacy');
    return { success: true, message: `Medicamento "${name}" atualizado com sucesso.` };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Erro ao atualizar medicamento.';
    return { success: false, message: msg };
  }
}

/**
 * 3. Excluir Medicamento com Validação Estrita de Propriedade (Anti-IDOR)
 */
export async function deleteProductAction(productId: string): Promise<ActionResponse> {
  try {
    const { profile } = await getAuthenticatedApprovedPharmacy();

    const existingProduct = await db.product.findById(productId);
    if (!existingProduct) {
      return { success: false, message: 'Produto não encontrado.' };
    }

    // Validação estrita de propriedade
    if (existingProduct.pharmacyId !== profile.id) {
      return {
        success: false,
        message: 'Acesso negado: Não é permitido remover produtos pertencentes a terceiros.',
      };
    }

    await db.product.delete(productId);

    revalidatePath('/dashboard/pharmacy');
    return { success: true, message: `Medicamento "${existingProduct.name}" removido do catálogo.` };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Erro ao remover medicamento.';
    return { success: false, message: msg };
  }
}

/**
 * 4. Atualizar Status do Pedido Local com Validação Estrita de Propriedade
 * Status válidos: PENDING, PREPARING, READY_FOR_DELIVERY, COMPLETED, CANCELLED
 * Transições terminais impedem reabrir pedidos cancelados/entregues (que
 * duplicaria a reposição de stock feita pelo servidor).
 */
export async function updateOrderStatusAction(
  orderId: string,
  newStatus: PharmacyOrderStatus,
  reason?: string
): Promise<ActionResponse> {
  try {
    const { profile } = await getAuthenticatedApprovedPharmacy();

    const order = await db.order.findById(orderId);
    if (!order) {
      return { success: false, message: 'Encomenda não encontrada.' };
    }

    // Validação de Propriedade: garante que a farmácia só altera pedidos dirigidos a ela
    if (order.pharmacyId !== profile.id) {
      return {
        success: false,
        message: 'Acesso negado: Esta encomenda pertence a outro estabelecimento farmacêutico.',
      };
    }

    // Encomendas com medicamentos sujeitos a receita (MSRM) só podem avançar
    // para preparação depois da validação clínica pelo Farmacêutico RT.
    if (
      newStatus === 'PREPARING' &&
      order.requiresPrescription &&
      order.prescriptionStatus !== 'APPROVED'
    ) {
      return {
        success: false,
        message: 'A receita médica tem de ser validada antes de iniciar a preparação da encomenda.',
      };
    }

    const validStatuses: PharmacyOrderStatus[] = [
      'PENDING',
      'PREPARING',
      'READY_FOR_DELIVERY',
      'COMPLETED',
      'CANCELLED',
    ];

    if (!validStatuses.includes(newStatus)) {
      return { success: false, message: 'Status de encomenda inválido.' };
    }

    const allowedTransitions: Record<PharmacyOrderStatus, PharmacyOrderStatus[]> = {
      PENDING: ['PREPARING', 'CANCELLED'],
      PREPARING: ['READY_FOR_DELIVERY', 'CANCELLED'],
      READY_FOR_DELIVERY: ['COMPLETED', 'CANCELLED'],
      COMPLETED: [],
      CANCELLED: [],
    };

    if (!allowedTransitions[order.status].includes(newStatus)) {
      return {
        success: false,
        message: `Transição de "${order.status}" para "${newStatus}" não é permitida.`,
      };
    }

    const updated = await db.order.updateStatus(orderId, newStatus, {
      reason: newStatus === 'CANCELLED' ? reason?.trim() || undefined : undefined,
      updatedBy: profile.responsavelTecnico,
    });

    const wasPaid = order.paymentDetails?.isPaid === true;
    await writeAuditLog({
      actorId: profile.userId,
      actorRole: 'PHARMACY_OWNER',
      action: 'ORDER_STATUS_CHANGED',
      entityType: 'Order',
      entityId: orderId,
      metadata: {
        orderNumber: order.orderNumber,
        from: order.status,
        to: newStatus,
        reason: newStatus === 'CANCELLED' ? reason?.trim() || null : null,
        refunded: newStatus === 'CANCELLED' && wasPaid,
        refundedAt: newStatus === 'CANCELLED' && wasPaid ? updated?.paymentDetails?.refundedAt ?? null : null,
      },
    });

    const refundSuffix =
      newStatus === 'CANCELLED' && order.paymentDetails?.isPaid
        ? ' O reembolso foi registado automaticamente.'
        : '';

    revalidatePath('/dashboard/pharmacy');
    revalidatePath('/orders');
    return {
      success: true,
      message: `Status da encomenda ${order.orderNumber} atualizado para "${newStatus}".${refundSuffix}`,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Erro ao atualizar status da encomenda.';
    return { success: false, message: msg };
  }
}

/**
 * 5. Validação Clínica de Receita Médica (OFA) pelo Farmacêutico Responsável Técnico
 * Garante propriedade da farmácia e dispara notificações + reposição de stock em caso de recusa
 */
export async function validateOrderPrescriptionAction(
  orderId: string,
  decision: 'APPROVED' | 'REJECTED',
  reason?: string
): Promise<ActionResponse> {
  try {
    const { profile } = await getAuthenticatedApprovedPharmacy();

    const order = await db.order.findById(orderId);
    if (!order) {
      return { success: false, message: 'Encomenda não encontrada.' };
    }

    if (order.pharmacyId !== profile.id) {
      return {
        success: false,
        message: 'Acesso negado: Esta encomenda pertence a outro estabelecimento farmacêutico.',
      };
    }

    if (!order.requiresPrescription) {
      return { success: false, message: 'Esta encomenda não contém medicamentos sujeitos a receita médica.' };
    }

    const validatorLabel = `${profile.responsavelTecnico} (${profile.carteiraProfissional})`;
    const updated = await db.order.validatePrescription(orderId, decision, validatorLabel, reason);

    if (!updated) {
      return { success: false, message: 'Não foi possível registar a validação da receita.' };
    }

    await writeAuditLog({
      actorId: profile.userId,
      actorRole: 'PHARMACY_OWNER',
      action: decision === 'APPROVED' ? 'PRESCRIPTION_APPROVED' : 'PRESCRIPTION_REJECTED',
      entityType: 'Order',
      entityId: orderId,
      metadata: {
        orderNumber: order.orderNumber,
        validatedBy: validatorLabel,
        reason: decision === 'REJECTED' ? reason?.trim() || null : null,
        stockRestored: decision === 'REJECTED',
        refunded: decision === 'REJECTED' && order.paymentDetails?.isPaid === true,
      },
    });

    revalidatePath('/dashboard/pharmacy');
    revalidatePath('/orders');

    return {
      success: true,
      message:
        decision === 'APPROVED'
          ? `Receita médica da encomenda ${order.orderNumber} validada por ${validatorLabel}.`
          : `Receita médica da encomenda ${order.orderNumber} rejeitada. Pedido anulado e stock reposto.${
              order.paymentDetails?.isPaid ? ' O reembolso foi registado automaticamente.' : ''
            }`,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Erro ao validar receita médica.';
    return { success: false, message: msg };
  }
}

