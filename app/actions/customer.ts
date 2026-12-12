'use server';

// ==============================================================================
// CasaFarma - Server Actions do Consumidor (Checkout, Pagamento e Acompanhamento)
// Lógica transacional adaptada a Angola: Multicaixa Express, Contra-entrega e Logística
// ==============================================================================

import { getCurrentSession } from '@/lib/auth/session';
import { normalizeAngolaPhone } from '@/lib/auth/validators';
import { db, DbOrderItem, PharmacyOrderStatus, DbOrder, DbPharmacyProfile } from '@/lib/db';
import { calculateDeliveryFee } from '@/lib/logistics/angolaDelivery';
import { generateAngolaPaymentDetails } from '@/lib/payments/angolaPayments';
import { writeAuditLog } from '@/lib/audit';
import {
  consumeRateLimit,
  rateLimitKey,
  RATE_LIMITS,
} from '@/lib/security/rateLimit';
import { revalidatePath } from 'next/cache';

interface CartItemPayload {
  productId: string;
  name: string;
  dosage: string;
  presentation: string;
  price: number;
  quantity: number;
  requiresPrescription: boolean;
  pharmacyId: string;
  pharmacyName: string;
}

interface PlaceOrderResult {
  success: boolean;
  error?: string;
  orderNumber?: string;
  orderId?: string;
  orderIds?: string[];
  code?: 'RATE_LIMITED';
  retryAfterSeconds?: number;
}

const ALLOWED_PAYMENT_METHODS = [
  'MULTICAIXA_EXPRESS',
  'MULTICAIXA_REFERENCE',
  'CASH_ON_DELIVERY',
  'POS_ON_DELIVERY',
] as const;

/**
 * Server Action para criar a encomenda a partir do carrinho do consumidor
 * Validações:
 * 1. Sessão ativa com papel CUSTOMER
 * 2. Preços anti-fraude (comparar preços do carrinho com a BD)
 * 3. Disponibilidade de stock e decréscimo atômico
 * 4. Receita médica obrigatória se algum item for MSRM
 * 5. Cálculo dinâmico de taxa logística para Angola (Luanda Zonas / Províncias)
 * 6. Geração de detalhes do Multicaixa Express ou contra-entrega
 */
export async function placeOrderAction(formData: FormData): Promise<PlaceOrderResult> {
  // 1. Autenticação
  const session = await getCurrentSession();
  if (!session || session.role !== 'CUSTOMER') {
    return { success: false, error: 'Deve iniciar sessão como utente para realizar encomendas.' };
  }

  const rate = await consumeRateLimit(
    rateLimitKey('order:create:user', session.userId),
    RATE_LIMITS.checkoutUser
  );
  if (!rate.allowed) {
    const minutes = Math.max(1, Math.ceil(rate.retryAfterSeconds / 60));
    return {
      success: false,
      code: 'RATE_LIMITED',
      retryAfterSeconds: rate.retryAfterSeconds,
      error: `Demasiados pedidos em pouco tempo. Tente novamente em ${minutes} minuto(s).`,
    };
  }

  // 2. Extrair dados do FormData
  const deliveryType = (formData.get('deliveryType') as 'HOME_DELIVERY' | 'STORE_PICKUP') || 'HOME_DELIVERY';
  const province = (formData.get('province') as string) || 'Luanda';
  const municipality = (formData.get('municipality') as string) || '';
  const district = (formData.get('district') as string) || '';
  const street = (formData.get('street') as string) || '';
  const referencePoint = (formData.get('referencePoint') as string) || '';
  const phone = (formData.get('phone') as string) || '';
  const paymentMethod = (formData.get('paymentMethod') as string) || 'MULTICAIXA_EXPRESS';
  const mcxPhone = (formData.get('mcxPhone') as string) || phone;
  const rawNeedsChangeFor = formData.get('needsChangeFor') as string;
  const needsChangeFor = rawNeedsChangeFor ? Number(rawNeedsChangeFor) : undefined;
  const cartItemsRaw = formData.get('cartItems') as string;
  const prescriptionFile = formData.get('prescriptionFile') as File | null;
  const prescriptionDataUrl = (formData.get('prescriptionDataUrl') as string) || '';

  // 3. Parsear itens do carrinho
  let cartItems: CartItemPayload[];
  try {
    cartItems = JSON.parse(cartItemsRaw);
  } catch {
    return { success: false, error: 'Dados do carrinho inválidos.' };
  }

  if (!cartItems || cartItems.length === 0) {
    return { success: false, error: 'O carrinho está vazio.' };
  }

  // 4. Método de pagamento e telefone angolano
  if (!ALLOWED_PAYMENT_METHODS.includes(paymentMethod as (typeof ALLOWED_PAYMENT_METHODS)[number])) {
    return { success: false, error: 'Método de pagamento inválido.' };
  }

  if (phone.trim()) {
    const phoneValidation = normalizeAngolaPhone(phone);
    if (!phoneValidation.isValid) {
      return { success: false, error: phoneValidation.error };
    }
  }

  if (mcxPhone.trim()) {
    const mcxValidation = normalizeAngolaPhone(mcxPhone);
    if (!mcxValidation.isValid) {
      return { success: false, error: mcxValidation.error };
    }
  }

  const normalizedPhone = phone.trim() ? normalizeAngolaPhone(phone).normalized : '';
  const normalizedMcxPhone = mcxPhone.trim()
    ? normalizeAngolaPhone(mcxPhone).normalized
    : normalizedPhone;

  if (needsChangeFor !== undefined && (!Number.isFinite(needsChangeFor) || needsChangeFor <= 0)) {
    return { success: false, error: 'O valor para troco deve ser um número positivo.' };
  }

  // 5. Validação de endereço para entrega ao domicílio
  if (deliveryType === 'HOME_DELIVERY') {
    if (!municipality.trim() || !street.trim() || !phone.trim()) {
      return { success: false, error: 'Endereço de entrega incompleto. Preencha município, rua e telefone de contacto angolano (+244).' };
    }
  }

  // 5. Validação anti-fraude: verificar preços e stock na BD
  let hasAnyPrescriptionItem = false;
  const orderItemsByPharmacy = new Map<
    string,
    { items: CartItemPayload[]; dbProducts: Map<string, Awaited<ReturnType<typeof db.product.findByIdWithPharmacy>>> }
  >();
  // Quantidade agregada por produto: linhas duplicadas no carrinho não podem
  // contornar o limite de stock disponível.
  const requestedQuantityByProduct = new Map<string, number>();

  for (const cartItem of cartItems) {
    if (!Number.isInteger(cartItem.quantity) || cartItem.quantity <= 0) {
      return { success: false, error: `Quantidade inválida para "${cartItem.name}".` };
    }

    // `findByIdWithPharmacy` apenas devolve produtos ativos de farmácias aprovadas.
    const dbProduct = await db.product.findByIdWithPharmacy(cartItem.productId);

    if (!dbProduct) {
      return {
        success: false,
        error: `Produto "${cartItem.name}" não está disponível ou a farmácia não se encontra homologada.`,
      };
    }

    // Anti-fraude: verificar se o preço no carrinho corresponde ao preço real
    if (dbProduct.price !== cartItem.price) {
      return {
        success: false,
        error: `O preço do medicamento "${cartItem.name}" foi atualizado para ${dbProduct.price.toLocaleString('pt-AO', { minimumFractionDigits: 2 })} Kz. Por favor atualize o seu carrinho.`,
      };
    }

    // Verificar stock agregado por produto
    const requestedTotal = (requestedQuantityByProduct.get(cartItem.productId) || 0) + cartItem.quantity;
    if (dbProduct.stock < requestedTotal) {
      return {
        success: false,
        error: `Stock insuficiente para "${cartItem.name}". Disponível: ${dbProduct.stock} un., Solicitado: ${requestedTotal} un.`,
      };
    }
    requestedQuantityByProduct.set(cartItem.productId, requestedTotal);

    // A obrigatoriedade de receita vem sempre do catálogo, nunca do cliente.
    const requiresPrescription = dbProduct.requiresPrescription;
    if (requiresPrescription) hasAnyPrescriptionItem = true;

    // Agrupar pela farmácia detentora real do produto — nunca pela farmácia
    // indicada pelo cliente, que poderia ser adulterada.
    const pharmacyId = dbProduct.pharmacyId;
    if (!orderItemsByPharmacy.has(pharmacyId)) {
      orderItemsByPharmacy.set(pharmacyId, { items: [], dbProducts: new Map() });
    }
    const group = orderItemsByPharmacy.get(pharmacyId)!;
    group.items.push({ ...cartItem, pharmacyId, pharmacyName: dbProduct.pharmacy.tradeName, requiresPrescription });
    group.dbProducts.set(cartItem.productId, dbProduct);
  }

  // 6. Validação regulatória: receita médica obrigatória se houver MSRM
  if (hasAnyPrescriptionItem && (!prescriptionFile || prescriptionFile.size === 0)) {
    return {
      success: false,
      error: 'Receita médica obrigatória. O seu pedido contém medicamentos sujeitos a prescrição médica (MSRM) segundo regulamentação ARMED/MINSA.',
    };
  }

  // Validação do ficheiro de receita no servidor (não confiar apenas no browser).
  // A receita é guardada como Data URL para que a farmácia veja exatamente o
  // documento enviado pelo utente (imagem ou PDF).
  let prescriptionUrl: string | undefined;
  if (prescriptionFile && prescriptionFile.size > 0) {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowedTypes.includes(prescriptionFile.type)) {
      return {
        success: false,
        error: 'Formato de receita inválido. Aceites: PDF, JPEG, PNG ou WebP.',
      };
    }
    if (prescriptionFile.size > 5 * 1024 * 1024) {
      return { success: false, error: 'A receita médica não pode exceder 5 MB.' };
    }

    const hasValidDataUrl =
      (prescriptionDataUrl.startsWith(`data:${prescriptionFile.type};base64,`) ||
        prescriptionDataUrl.startsWith(`data:${prescriptionFile.type},`)) &&
      prescriptionDataUrl.length < 7_500_000;

    if (hasValidDataUrl) {
      prescriptionUrl = prescriptionDataUrl;
    } else {
      const buffer = Buffer.from(await prescriptionFile.arrayBuffer());
      prescriptionUrl = `data:${prescriptionFile.type};base64,${buffer.toString('base64')}`;
    }
  }

  // 7. Cálculo logístico oficial de Angola por Município / Província (zonas da BD)
  const deliveryZones = await db.deliveryZone.listActive();
  if (deliveryType === 'HOME_DELIVERY' && deliveryZones.length === 0) {
    return {
      success: false,
      error:
        'Não há zonas de entrega ativas. Contacte o apoio ou tente novamente mais tarde.',
    };
  }
  const deliveryCalc = calculateDeliveryFee(province, municipality, deliveryType, deliveryZones);
  const deliveryFee = deliveryCalc.fee;

  // 8. Reservar stock de forma atómica antes de criar as encomendas.
  // O decremento acontece num único passo síncrono na BD, evitando que pedidos
  // concorrentes validem o mesmo stock antes de qualquer escrita.
  const reservedStock: { productId: string; quantity: number }[] = [];

  const releaseReservedStock = async () => {
    for (const reservation of reservedStock) {
      await db.product.incrementStock(reservation.productId, reservation.quantity);
    }
    reservedStock.length = 0;
  };

  for (const [productId, quantity] of requestedQuantityByProduct) {
    const reserved = await db.product.decrementStock(productId, quantity);
    if (!reserved) {
      await releaseReservedStock();
      const product = await db.product.findById(productId);
      return {
        success: false,
        error: `Stock insuficiente para concluir a encomenda${product ? ` (${product.name})` : ''}. Atualize o carrinho e tente novamente.`,
      };
    }
    reservedStock.push({ productId, quantity });
  }

  // 9. Criar encomendas (o stock já se encontra reservado)
  const orderNumbers: string[] = [];
  const createdOrderIds: string[] = [];

  const generateOrderNumber = async (): Promise<string> => {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const candidate = `CF-AO-${new Date().getFullYear()}-${String(
        Math.floor(10000 + Math.random() * 90000)
      ).substring(0, 5)}`;
      if (!(await db.order.existsByOrderNumber(candidate))) return candidate;
    }
    throw new Error('Não foi possível gerar um número de encomenda único. Tente novamente.');
  };

  try {
    for (const [pharmacyId, group] of orderItemsByPharmacy) {
      const orderItems: DbOrderItem[] = group.items.map((item, index) => ({
        id: `item-${Date.now()}-${index}-${Math.random().toString(36).substring(2, 5)}`,
        orderId: '', // Preenchido após criação
        productId: item.productId,
        productName: item.name,
        dosage: item.dosage,
        presentation: item.presentation,
        unitPrice: item.price,
        quantity: item.quantity,
        requiresPrescription: item.requiresPrescription,
        subtotal: item.price * item.quantity,
      }));

      const subtotal = orderItems.reduce((acc, item) => acc + item.subtotal, 0);
      const totalAmount = subtotal + deliveryFee;
      const orderNumber = await generateOrderNumber();

      // Buscar dados do utente
      const user = await db.user.findById(session.userId);

      const pharmacyHasPrescription = group.items.some((i) => i.requiresPrescription);

      // Gerar detalhes estruturados de pagamento de Angola
      const paymentDetails = generateAngolaPaymentDetails(paymentMethod, totalAmount, {
        customerPhone: normalizedMcxPhone || user?.phone,
        needsChangeFor,
      });

      const order = await db.order.create({
        orderNumber,
        customerId: session.userId,
        customerName: user?.fullName || 'Utente',
        customerPhone: normalizedPhone || user?.phone || '',
        pharmacyId,
        status: 'PENDING' as PharmacyOrderStatus,
        requiresPrescription: pharmacyHasPrescription,
        prescriptionUrl: pharmacyHasPrescription ? prescriptionUrl : undefined,
        prescriptionStatus: pharmacyHasPrescription ? 'PENDING_VALIDATION' : undefined,
        subtotal,
        deliveryFee,
        totalAmount,
        deliveryType,
        shippingProvince: province,
        shippingMunicipality: municipality || 'Luanda',
        shippingDistrict: district,
        shippingStreet: deliveryType === 'STORE_PICKUP' ? 'Levantamento no Balcão da Farmácia' : street,
        shippingReferencePoint: referencePoint,
        paymentMethod,
        paymentDetails,
        items: orderItems,
      });

      // Vincular orderId nos itens
      for (const orderItem of order.items) {
        orderItem.orderId = order.id;
      }

      await writeAuditLog({
        actorId: session.userId,
        actorRole: 'CUSTOMER',
        action: 'ORDER_CREATED',
        entityType: 'Order',
        entityId: order.id,
        metadata: {
          orderNumber: order.orderNumber,
          pharmacyId,
          totalAmount,
          paymentMethod,
          requiresPrescription: pharmacyHasPrescription,
        },
      });

      orderNumbers.push(orderNumber);
      createdOrderIds.push(order.id);
    }
  } catch (err: unknown) {
    // Rollback completo: cancela encomendas já criadas (repondo o respetivo
    // stock) e liberta apenas as reservas que ainda não pertencem a nenhuma
    // encomenda persistida.
    if (createdOrderIds.length > 0) {
      const coveredProductIds = new Set<string>();
      for (const orderId of createdOrderIds) {
        const created = await db.order.findById(orderId);
        const cancelled = await db.order.cancelOrder(
          orderId,
          'Falha ao processar o checkout multi-farmácia. Encomenda anulada automaticamente.'
        );
        if (cancelled.success && created) {
          for (const item of created.items) coveredProductIds.add(item.productId);
        }
      }

      for (let i = reservedStock.length - 1; i >= 0; i -= 1) {
        if (coveredProductIds.has(reservedStock[i].productId)) {
          reservedStock.splice(i, 1);
        }
      }
    }

    await releaseReservedStock();
    const msg = err instanceof Error ? err.message : 'Erro ao criar a encomenda.';
    return { success: false, error: msg };
  }

  revalidatePath('/dashboard/customer');
  revalidatePath('/orders');

  return {
    success: true,
    orderNumber: orderNumbers.join(', '),
    orderId: createdOrderIds[0],
    orderIds: createdOrderIds,
  };
}

/**
 * Server Action para o utente cancelar uma encomenda (com reposição automática de estoque)
 */
export async function cancelCustomerOrderAction(
  orderId: string,
  reason: string
): Promise<{ success: boolean; message: string }> {
  try {
    const session = await getCurrentSession();
    if (!session || session.role !== 'CUSTOMER') {
      return { success: false, message: 'Sessão inválida.' };
    }

    const order = await db.order.findById(orderId);
    if (!order) {
      return { success: false, message: 'Encomenda não encontrada.' };
    }

    // Anti-IDOR: Utente só pode cancelar pedidos que lhe pertencem
    if (order.customerId !== session.userId) {
      return { success: false, message: 'Acesso negado: Este pedido pertence a outro utilizador.' };
    }

    // Só é possível cancelar se ainda estiver PENDING ou PREPARING
    if (order.status === 'READY_FOR_DELIVERY' || order.status === 'COMPLETED') {
      return {
        success: false,
        message: 'Não é possível cancelar uma encomenda que já se encontra em rota de entrega ou já foi entregue.',
      };
    }

    const result = await db.order.cancelOrder(
      orderId,
      reason || 'Cancelamento solicitado pelo cliente no painel da CasaFarma.'
    );

    if (!result.success) {
      return { success: false, message: result.error || 'Erro ao cancelar encomenda.' };
    }

    // Se a encomenda já tinha sido paga, `cancelOrder`/`updateStatus` regista
    // automaticamente o reembolso (fonte única de verdade para todos os atores).
    const wasPaid = order.paymentDetails?.isPaid === true;

    await writeAuditLog({
      actorId: session.userId,
      actorRole: 'CUSTOMER',
      action: 'ORDER_CANCELLED',
      entityType: 'Order',
      entityId: orderId,
      metadata: {
        orderNumber: order.orderNumber,
        reason: reason || 'Cancelamento solicitado pelo cliente.',
        from: order.status,
        refunded: wasPaid,
      },
    });

    revalidatePath('/dashboard/customer');
    revalidatePath('/orders');
    return {
      success: true,
      message: wasPaid
        ? `Encomenda #${order.orderNumber} cancelada. O stock foi reposto e o reembolso do valor pago será processado.`
        : `Encomenda #${order.orderNumber} cancelada com sucesso. O stock foi reposto.`,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Erro ao processar o cancelamento.';
    return { success: false, message: msg };
  }
}

/**
 * Server Action para simular a confirmação de pagamento Multicaixa Express
 */
export async function simulateCustomerPaymentAction(
  orderId: string
): Promise<{ success: boolean; message: string }> {
  try {
    const session = await getCurrentSession();
    if (!session || session.role !== 'CUSTOMER') {
      return { success: false, message: 'Sessão inválida.' };
    }

    const order = await db.order.findById(orderId);
    if (!order) {
      return { success: false, message: 'Encomenda não encontrada.' };
    }

    if (order.customerId !== session.userId) {
      return { success: false, message: 'Acesso negado.' };
    }

    if (order.status === 'CANCELLED' || order.status === 'COMPLETED') {
      return {
        success: false,
        message: 'Não é possível confirmar o pagamento de uma encomenda cancelada ou já concluída.',
      };
    }

    if (order.paymentDetails?.isPaid) {
      return { success: false, message: 'O pagamento desta encomenda já se encontra confirmado.' };
    }

    // Apenas os métodos Multicaixa podem ser liquidados antecipadamente nesta simulação.
    if (order.paymentMethod !== 'MULTICAIXA_EXPRESS' && order.paymentMethod !== 'MULTICAIXA_REFERENCE') {
      return {
        success: false,
        message: 'Este método de pagamento é liquidado no ato da entrega e não pode ser confirmado antecipadamente.',
      };
    }

    await db.order.confirmPayment(orderId);

    await writeAuditLog({
      actorId: session.userId,
      actorRole: 'CUSTOMER',
      action: 'PAYMENT_CONFIRMED',
      entityType: 'Order',
      entityId: orderId,
      metadata: {
        orderNumber: order.orderNumber,
        paymentMethod: order.paymentMethod,
        amount: order.totalAmount,
      },
    });

    revalidatePath('/dashboard/customer');
    revalidatePath('/orders');
    return {
      success: true,
      message: `Pagamento da encomenda #${order.orderNumber} confirmado com sucesso via Multicaixa Express!`,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Erro ao confirmar pagamento.';
    return { success: false, message: msg };
  }
}

/**
 * Server Action para carregar encomendas do utente
 */
export async function getCustomerOrdersAction(): Promise<{
  success: boolean;
  orders: (DbOrder & { pharmacy?: DbPharmacyProfile })[];
}> {
  const session = await getCurrentSession();
  if (!session || session.role !== 'CUSTOMER') {
    return { success: false, orders: [] };
  }

  const orders = await db.order.listByCustomer(session.userId);
  return { success: true, orders };
}
