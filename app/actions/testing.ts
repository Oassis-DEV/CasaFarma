'use server';

// ==============================================================================
// CasaFarma - Server Actions para o Testing & QA Control Center (/testing)
// Permite alternância rápida de papéis, simulação de fluxos, testes automatizados
// e inspeção/reset da base de dados PostgreSQL.
// ==============================================================================

import {
  db,
  DbDeliveryZone,
  DbOrder,
  DbPharmacyProfile,
  DbProduct,
  PharmacyOrderStatus,
  resetSeedDatabase,
} from '@/lib/db';
import { createSession, destroySession, getCurrentSession } from '@/lib/auth/session';
import { hashPassword, signSessionToken, verifyPassword, verifySessionToken, SessionPayload } from '@/lib/auth/crypto';
import { UserRole, VerificationStatus } from '@/lib/auth/constants';
import {
  normalizeAngolaPhone,
  validateAngolaNIF,
  validatePasswordStrength,
  validatePharmacyRegistration,
} from '@/lib/auth/validators';
import { calculateDeliveryFee } from '@/lib/logistics/angolaDelivery';
import { generateAngolaPaymentDetails } from '@/lib/payments/angolaPayments';
import { formatOrderNotificationMessage } from '@/lib/notifications/orderNotifications';
import { revalidatePath } from 'next/cache';
import { demoModeEnabled } from '@/lib/auth/demoCredentials';
import { writeAuditLog } from '@/lib/audit';

/**
 * O Painel de Testes expõe impersonação de utilizadores e reset da base de dados.
 * Fica restrito a administradores autenticados em qualquer ambiente (dev ou produção).
 */
async function assertQaAccess(): Promise<SessionPayload> {
  if (!demoModeEnabled()) {
    throw new Error('O Painel de Testes & QA está desativado neste ambiente.');
  }
  const session = await getCurrentSession();
  if (!session || session.role !== 'ADMIN') {
    throw new Error('Acesso restrito: o Painel de Testes & QA só está disponível para administradores.');
  }
  return session;
}

export interface SafeUserSnapshot {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  nif?: string;
  role: UserRole;
  isActive: boolean;
}

export interface TestingSnapshot {
  session: SessionPayload | null;
  users: SafeUserSnapshot[];
  pharmacies: DbPharmacyProfile[];
  products: DbProduct[];
  orders: (DbOrder & { pharmacy?: DbPharmacyProfile })[];
  deliveryZones: DbDeliveryZone[];
}

export interface QaTestResult {
  id: string;
  category: string;
  name: string;
  passed: boolean;
  durationMs: number;
  detail: string;
}

function sanitizeUsers(users: Awaited<ReturnType<typeof db.user.listAll>>): SafeUserSnapshot[] {
  return users.map((u) => ({
    id: u.id,
    email: u.email,
    fullName: u.fullName,
    phone: u.phone,
    nif: u.nif,
    role: u.role,
    isActive: u.isActive,
  }));
}

async function buildSnapshot(): Promise<TestingSnapshot> {
  const [session, users, pharmacies, products, orders, deliveryZones] = await Promise.all([
    getCurrentSession(),
    db.user.listAll(),
    db.pharmacyProfile.listAll(),
    db.product.listAll(),
    db.order.listAll(),
    db.deliveryZone.listActive(),
  ]);

  return {
    session,
    users: sanitizeUsers(users),
    pharmacies,
    products,
    orders,
    deliveryZones,
  };
}

export async function getTestingSnapshotAction(): Promise<TestingSnapshot> {
  await assertQaAccess();
  return buildSnapshot();
}

export async function switchPersonaAction(
  identifier: string
): Promise<{ success: boolean; message: string; snapshot: TestingSnapshot; recommendedPortal: string }> {
  await assertQaAccess();
  const actor = await getCurrentSession();
  if (identifier === 'LOGOUT') {
    await destroySession();
    revalidatePath('/');
    revalidatePath('/testing');
    return {
      success: true,
      message: 'Sessão encerrada (Visitante / Guest).',
      snapshot: await buildSnapshot(),
      recommendedPortal: '/auth/login',
    };
  }

  const user = await db.user.findByEmailOrPhone(identifier);
  if (!user) {
    return {
      success: false,
      message: `Utilizador "${identifier}" não encontrado.`,
      snapshot: await buildSnapshot(),
      recommendedPortal: '/testing',
    };
  }

  let recommendedPortal = '/dashboard/customer';
  if (user.role === 'ADMIN') {
    await createSession({
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      role: 'ADMIN',
    });
    recommendedPortal = '/dashboard/admin';
  } else if (user.role === 'PHARMACY_OWNER') {
    const profile = await db.pharmacyProfile.findByUserId(user.id);
    await createSession({
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      role: 'PHARMACY_OWNER',
      pharmacyId: profile?.id,
      tradeName: profile?.tradeName,
      verificationStatus: profile?.statusVerificacao,
    });
    recommendedPortal =
      profile?.statusVerificacao === 'APPROVED'
        ? '/dashboard/pharmacy'
        : '/dashboard/pharmacy/pending-approval';
  } else {
    await createSession({
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      role: 'CUSTOMER',
    });
    recommendedPortal = '/marketplace';
  }

  revalidatePath('/');
  revalidatePath('/testing');
  revalidatePath('/orders');

  await writeAuditLog({
    actorId: actor?.userId ?? null,
    actorRole: actor?.role ?? null,
    action: 'QA_IMPERSONATION',
    entityType: 'User',
    entityId: user.id,
    metadata: {
      identifier,
      targetRole: user.role,
      recommendedPortal,
    },
  });
  revalidatePath('/dashboard/customer');
  revalidatePath('/dashboard/pharmacy');
  revalidatePath('/dashboard/admin');

  return {
    success: true,
    message: `Sessão alterada para ${user.fullName} (${user.role}).`,
    snapshot: await buildSnapshot(),
    recommendedPortal,
  };
}

export async function setPharmacyStatusTestAction(
  pharmacyId: string,
  status: VerificationStatus,
  reason?: string
): Promise<{ success: boolean; message: string; snapshot: TestingSnapshot }> {
  const actor = await assertQaAccess();
  const updated = await db.pharmacyProfile.updateStatus(
    pharmacyId,
    status,
    actor.userId,
    status === 'REJECTED' || status === 'SUSPENDED'
      ? reason || 'Alterado via Painel de Testes QA'
      : undefined
  );

  if (!updated) {
    return {
      success: false,
      message: 'Farmácia não encontrada.',
      snapshot: await buildSnapshot(),
    };
  }

  revalidatePath('/testing');
  revalidatePath('/dashboard/admin');
  revalidatePath('/dashboard/pharmacy');
  revalidatePath('/marketplace');

  return {
    success: true,
    message: `Estado de "${updated.tradeName}" alterado para ${status}.`,
    snapshot: await buildSnapshot(),
  };
}

export async function createTestOrderAction(params: {
  mode: 'OTC' | 'PRESCRIPTION';
  paymentMethod: string;
  province: string;
  municipality: string;
  deliveryType: 'HOME_DELIVERY' | 'STORE_PICKUP';
}): Promise<{ success: boolean; message: string; snapshot: TestingSnapshot }> {
  await assertQaAccess();
  const [users, activeProducts, deliveryZones] = await Promise.all([
    db.user.listAll(),
    db.product.listActiveWithPharmacy(),
    db.deliveryZone.listActive(),
  ]);

  const customer = users.find((u) => u.role === 'CUSTOMER' && u.isActive);
  const wantPrescription = params.mode === 'PRESCRIPTION';
  const product =
    activeProducts.find((p) => p.requiresPrescription === wantPrescription && p.stock >= 1) ??
    activeProducts.find((p) => p.requiresPrescription === wantPrescription);

  if (!customer || !product) {
    return {
      success: false,
      message: 'Dados na base de dados insuficientes para criar pedido de teste (verifique se existem utentes e produtos ativos).',
      snapshot: await buildSnapshot(),
    };
  }

  if (product.stock < 1) {
    return {
      success: false,
      message: `Produto "${product.name}" sem stock disponível. Faça Reset DB ou reponha stock.`,
      snapshot: await buildSnapshot(),
    };
  }

  const deliveryCalc = calculateDeliveryFee(
    params.province,
    params.municipality,
    params.deliveryType,
    deliveryZones
  );
  const qty = 1;
  const subtotal = product.price * qty;
  const totalAmount = subtotal + deliveryCalc.fee;
  const orderNumber = `CF-AO-${new Date().getFullYear()}-${String(Math.floor(10000 + Math.random() * 90000)).substring(0, 5)}`;

  const paymentDetails = generateAngolaPaymentDetails(params.paymentMethod, totalAmount, {
    customerPhone: customer.phone,
    needsChangeFor: params.paymentMethod === 'CASH_ON_DELIVERY' ? totalAmount + 2000 : undefined,
  });

  const order = await db.order.create({
    orderNumber,
    customerId: customer.id,
    customerName: customer.fullName,
    customerPhone: customer.phone,
    pharmacyId: product.pharmacyId,
    status: 'PENDING',
    requiresPrescription: product.requiresPrescription,
    prescriptionUrl: product.requiresPrescription
      ? `https://docs.casafarma.ao/receitas/qa_rx_${Date.now()}.pdf`
      : undefined,
    prescriptionStatus: product.requiresPrescription ? 'PENDING_VALIDATION' : undefined,
    subtotal,
    deliveryFee: deliveryCalc.fee,
    totalAmount,
    deliveryType: params.deliveryType,
    shippingProvince: params.province,
    shippingMunicipality: params.municipality,
    shippingDistrict: 'Zona QA',
    shippingStreet:
      params.deliveryType === 'STORE_PICKUP'
        ? 'Levantamento no Balcão da Farmácia'
        : 'Rua Comandante Che Guevara, nº 42 (Teste QA)',
    shippingReferencePoint: 'Junto ao Largo QA CasaFarma',
    paymentMethod: params.paymentMethod,
    paymentDetails,
    items: [
      {
        id: `item-qa-${Date.now()}`,
        orderId: '',
        productId: product.id,
        productName: product.name,
        dosage: product.dosage,
        presentation: product.presentation,
        unitPrice: product.price,
        quantity: qty,
        requiresPrescription: product.requiresPrescription,
        subtotal,
      },
    ],
  });

  order.items[0].orderId = order.id;

  // Reserva de stock atómica: o pedido só fica válido se a baixa tiver êxito.
  const reserved = await db.product.decrementStock(product.id, qty);
  if (!reserved) {
    await db.order.delete(order.id);
    return {
      success: false,
      message: `Produto "${product.name}" sem stock suficiente. Faça Reset DB ou reponha stock.`,
      snapshot: await buildSnapshot(),
    };
  }

  revalidatePath('/testing');
  revalidatePath('/orders');
  revalidatePath('/dashboard/pharmacy');
  revalidatePath('/dashboard/admin');

  return {
    success: true,
    message: `Pedido #${order.orderNumber} (${params.mode}) criado! Stock de "${product.name}": ${product.stock} → ${product.stock - qty}.`,
    snapshot: await buildSnapshot(),
  };
}

export async function advanceOrderStatusTestAction(
  orderId: string,
  newStatus: PharmacyOrderStatus
): Promise<{ success: boolean; message: string; snapshot: TestingSnapshot }> {
  await assertQaAccess();
  const updated = await db.order.updateStatus(orderId, newStatus, {
    reason: newStatus === 'CANCELLED' ? 'Cancelamento simulado via Painel QA' : undefined,
    updatedBy: 'QA-Simulator',
  });

  if (!updated) {
    return {
      success: false,
      message: 'Pedido não encontrado.',
      snapshot: await buildSnapshot(),
    };
  }

  revalidatePath('/testing');
  revalidatePath('/orders');
  revalidatePath('/dashboard/pharmacy');
  revalidatePath('/dashboard/admin');

  return {
    success: true,
    message: `Pedido #${updated.orderNumber} → ${newStatus}.${newStatus === 'CANCELLED' ? ' Stock reposto automaticamente!' : ''}`,
    snapshot: await buildSnapshot(),
  };
}

export async function validatePrescriptionTestAction(
  orderId: string,
  decision: 'APPROVED' | 'REJECTED'
): Promise<{ success: boolean; message: string; snapshot: TestingSnapshot }> {
  await assertQaAccess();
  const existingOrder = await db.order.findById(orderId);
  if (!existingOrder) {
    return {
      success: false,
      message: 'Pedido não encontrado.',
      snapshot: await buildSnapshot(),
    };
  }
  const pharmacy = await db.pharmacyProfile.findById(existingOrder.pharmacyId);
  const validatorLabel = pharmacy
    ? `${pharmacy.responsavelTecnico} (${pharmacy.carteiraProfissional})`
    : 'Responsável Técnico (OFA)';

  const updated = await db.order.validatePrescription(
    orderId,
    decision,
    validatorLabel,
    decision === 'REJECTED' ? 'Receita expirada na simulação QA' : undefined
  );

  if (!updated) {
    return {
      success: false,
      message: 'Pedido não encontrado.',
      snapshot: await buildSnapshot(),
    };
  }

  revalidatePath('/testing');
  revalidatePath('/orders');
  revalidatePath('/dashboard/pharmacy');

  return {
    success: true,
    message: `Receita do pedido #${updated.orderNumber} marcada como ${decision}.`,
    snapshot: await buildSnapshot(),
  };
}

export async function confirmPaymentTestAction(
  orderId: string
): Promise<{ success: boolean; message: string; snapshot: TestingSnapshot }> {
  await assertQaAccess();
  const updated = await db.order.confirmPayment(orderId);

  if (!updated) {
    return {
      success: false,
      message: 'Pedido não encontrado.',
      snapshot: await buildSnapshot(),
    };
  }

  revalidatePath('/testing');
  revalidatePath('/orders');
  revalidatePath('/dashboard/pharmacy');

  return {
    success: true,
    message: `Pagamento do pedido #${updated.orderNumber} confirmado com sucesso!`,
    snapshot: await buildSnapshot(),
  };
}

export async function resetDatabaseTestAction(): Promise<{
  success: boolean;
  message: string;
  snapshot: TestingSnapshot;
}> {
  await assertQaAccess();
  const actor = await getCurrentSession();
  await resetSeedDatabase();

  await writeAuditLog({
    actorId: actor?.userId ?? null,
    actorRole: actor?.role ?? null,
    action: 'QA_DATABASE_RESET',
    entityType: 'System',
    entityId: null,
    metadata: { dataset: 'demo-seed' },
  });

  revalidatePath('/');
  revalidatePath('/testing');
  revalidatePath('/marketplace');
  revalidatePath('/orders');
  revalidatePath('/dashboard/customer');
  revalidatePath('/dashboard/pharmacy');
  revalidatePath('/dashboard/admin');

  return {
    success: true,
    message: 'Base de dados restaurada para o estado inicial de fábrica (Seed).',
    snapshot: await buildSnapshot(),
  };
}

export async function runAutomatedQaSuiteAction(): Promise<{
  results: QaTestResult[];
  snapshot: TestingSnapshot;
}> {
  await assertQaAccess();
  const results: QaTestResult[] = [];

  const runCheck = async (
    id: string,
    category: string,
    name: string,
    fn: () => Promise<string>
  ) => {
    const start = Date.now();
    try {
      const detail = await fn();
      results.push({
        id,
        category,
        name,
        passed: true,
        durationMs: Date.now() - start,
        detail,
      });
    } catch (err) {
      results.push({
        id,
        category,
        name,
        passed: false,
        durationMs: Date.now() - start,
        detail: err instanceof Error ? err.message : 'Erro desconhecido',
      });
    }
  };

  // 1. Crypto Hash & Verify
  await runCheck('qa-01', 'Segurança & Criptografia', 'PBKDF2-SHA512 Hash & Timing-Safe Verify', async () => {
    const hash = await hashPassword('CasaFarma2026!');
    const ok = await verifyPassword('CasaFarma2026!', hash);
    const bad = await verifyPassword('SenhaErrada', hash);
    if (!ok || bad) throw new Error('Falha na verificação de hash PBKDF2');
    return `Hash gerado (${hash.slice(0, 20)}...), senha correta aceite e senha errada rejeitada.`;
  });

  // 2. HMAC Session Token Sign & Tamper Rejection
  await runCheck('qa-02', 'Segurança & Criptografia', 'HMAC-SHA256 Token Sign & Tamper Check', async () => {
    const token = await signSessionToken(
      {
        userId: 'qa-user',
        email: 'qa@casafarma.ao',
        fullName: 'QA User',
        phone: '+244923000000',
        role: 'CUSTOMER',
        sessionVersion: 0,
      },
      300
    );
    const verified = await verifySessionToken(token);
    const tampered = await verifySessionToken(`${token}tamper`);
    if (!verified || verified.userId !== 'qa-user' || tampered !== null) {
      throw new Error('Falha na assinatura ou deteção de adulteração de token');
    }
    return 'Token assinado, verificado e adulteração bloqueada com sucesso.';
  });

  // 3. Angola Phone Validator
  await runCheck('qa-03', 'Validadores Angola', 'Normalização Telefone (+244 9XX XXX XXX)', async () => {
    const valid1 = normalizeAngolaPhone('923 111 222');
    const valid2 = normalizeAngolaPhone('+244944555666');
    const invalid = normalizeAngolaPhone('12345');
    if (!valid1.isValid || valid1.normalized !== '+244923111222' || !valid2.isValid || invalid.isValid) {
      throw new Error('Validador de terminal telefónico angolano falhou');
    }
    return `Normalizado: ${valid1.normalized} e rejeitado formato inválido.`;
  });

  // 4. NIF & Password Validators
  await runCheck('qa-04', 'Validadores Angola', 'NIF (10 dígitos) & Política de Senha Forte', async () => {
    const nifOk = validateAngolaNIF('5412345678');
    const nifBad = validateAngolaNIF('12345');
    const passOk = validatePasswordStrength('Angola2026!');
    const passBad = validatePasswordStrength('fraca');
    if (!nifOk.isValid || nifBad.isValid || !passOk.isValid || passBad.isValid) {
      throw new Error('Falha na validação de NIF ou força de senha');
    }
    return 'NIF de 10 dígitos e requisitos de senha forte validados.';
  });

  // 5. Pharmacy Regulatory Validator
  await runCheck('qa-05', 'Conformidade MINSA', 'Obrigatoriedade de Alvará, Licença MINSA e OFA', async () => {
    const res = validatePharmacyRegistration({
      fullName: 'Dr. Teste',
      email: 'teste@farmacia.ao',
      phone: '+244923111222',
      password: 'Password123',
      tradeName: 'Farmácia Teste',
      legalName: 'Teste Lda.',
      nif: '5412345678',
      alvaraComercialNumber: '',
      alvaraComercialUrl: '',
      licencaMinsaNumber: '',
      licencaMinsaUrl: '',
      responsavelTecnico: '',
      carteiraProfissional: '',
      province: 'Luanda',
      municipality: 'Luanda',
      districtOrBairro: 'Maianga',
      street: 'Rua 1',
      referencePoint: 'Centro',
    });
    if (res.isValid || res.errors.length < 4) {
      throw new Error('Cadastro incompleto não foi bloqueado pelo validador regulatório');
    }
    return `Bloqueou corretamente cadastro sem licenças (${res.errors.length} erros reportados).`;
  });

  // 6. Angola Logistics Fee Calculator (usando zonas persistidas na BD)
  await runCheck('qa-06', 'Logística Angola', 'Cálculo de Taxas a partir da BD (Luanda Zonas, Províncias & Click & Collect)', async () => {
    const zones = await db.deliveryZone.listActive();
    if (zones.length === 0) throw new Error('Nenhuma zona de entrega ativa na base de dados');
    const centro = calculateDeliveryFee('Luanda', 'Luanda Centro', 'HOME_DELIVERY', zones);
    const viana = calculateDeliveryFee('Luanda', 'Viana', 'HOME_DELIVERY', zones);
    const benguela = calculateDeliveryFee('Benguela', 'Benguela', 'HOME_DELIVERY', zones);
    const pickup = calculateDeliveryFee('Luanda', 'Talatona', 'STORE_PICKUP', zones);
    if (centro.fee !== 1000 || viana.fee !== 2500 || benguela.fee !== 3500 || pickup.fee !== 0) {
      throw new Error(`Taxas inesperadas: ${centro.fee}/${viana.fee}/${benguela.fee}/${pickup.fee}`);
    }
    return `${zones.length} zonas da BD: Centro=${centro.fee} Kz, Viana=${viana.fee} Kz, Benguela=${benguela.fee} Kz, Click&Collect=${pickup.fee} Kz.`;
  });

  // 7. Angola Payment Generator
  await runCheck('qa-07', 'Pagamentos EMIS', 'Geração de Referência EMIS & Push MCX Express', async () => {
    const mcx = generateAngolaPaymentDetails('MULTICAIXA_EXPRESS', 5000, { customerPhone: '+244923111222' });
    const ref = generateAngolaPaymentDetails('MULTICAIXA_REFERENCE', 7500);
    const cod = generateAngolaPaymentDetails('CASH_ON_DELIVERY', 3000, { needsChangeFor: 5000 });
    if (
      !mcx.reference ||
      ref.entity !== '00123' ||
      !/^\d{3} \d{3} \d{3}$/.test(ref.reference || '') ||
      cod.changeAmount !== 2000
    ) {
      throw new Error('Falha na geração de payload EMIS/Troco');
    }
    return `Entidade ${ref.entity}, Ref ${ref.reference}, Troco calculado: ${cod.changeAmount} Kz.`;
  });

  // 8. Marketplace Isolation (Approved only)
  await runCheck('qa-08', 'RBAC & Marketplace', 'Isolamento de Catálogo (Apenas Farmácias APPROVED)', async () => {
    const active = await db.product.listActiveWithPharmacy();
    const hasUnapproved = active.some((p) => p.pharmacy.statusVerificacao !== 'APPROVED');
    if (active.length === 0 || hasUnapproved) {
      throw new Error('Produto de farmácia não aprovada exposto no catálogo público');
    }
    return `${active.length} produtos ativos no marketplace, 100% de farmácias homologadas (APPROVED).`;
  });

  // 9. Transactional Stock Integrity (Order Create -> Stock Decrement -> Cancel -> Stock Restore)
  await runCheck('qa-09', 'Transações & Stock', 'Decréscimo de Stock e Reposição Automática ao Cancelar', async () => {
    const [activeProducts, users] = await Promise.all([
      db.product.listActiveWithPharmacy(),
      db.user.listAll(),
    ]);
    const targetProduct = activeProducts.find((p) => !p.requiresPrescription && p.stock >= 2) ?? activeProducts.find((p) => p.stock >= 2);
    const customer = users.find((u) => u.role === 'CUSTOMER' && u.isActive);
    if (!targetProduct || !customer) throw new Error('Dados insuficientes na BD para testar reserva de stock');
    const stockBefore = targetProduct.stock;

    // Simular criação + decremento
    const testOrder = await db.order.create({
      orderNumber: `CF-QA-${Date.now()}`,
      customerId: customer.id,
      customerName: customer.fullName,
      customerPhone: customer.phone,
      pharmacyId: targetProduct.pharmacyId,
      status: 'PENDING',
      requiresPrescription: false,
      subtotal: targetProduct.price * 2,
      deliveryFee: 1000,
      totalAmount: targetProduct.price * 2 + 1000,
      deliveryType: 'HOME_DELIVERY',
      shippingProvince: 'Luanda',
      shippingMunicipality: 'Luanda',
      shippingDistrict: 'Maianga',
      shippingStreet: 'Rua QA',
      shippingReferencePoint: 'QA',
      paymentMethod: 'MULTICAIXA_EXPRESS',
      items: [
        {
          id: `qa-item-${Date.now()}`,
          orderId: '',
          productId: targetProduct.id,
          productName: targetProduct.name,
          dosage: targetProduct.dosage,
          presentation: targetProduct.presentation,
          unitPrice: targetProduct.price,
          quantity: 2,
          requiresPrescription: false,
          subtotal: targetProduct.price * 2,
        },
      ],
    });
    await db.product.decrementStock(targetProduct.id, 2);
    const afterCreate = await db.product.findById(targetProduct.id);
    // Guardar o valor primitivo antes do cancelamento repor o stock.
    const stockAfterCreate = afterCreate?.stock;

    // Cancelar e validar reposição
    await db.order.cancelOrder(testOrder.id, 'Limpeza automática de teste QA');
    const afterCancel = await db.product.findById(targetProduct.id);

    if (stockAfterCreate !== stockBefore - 2 || afterCancel?.stock !== stockBefore) {
      throw new Error(
        `Inconsistência de stock: inicial=${stockBefore}, pós-pedido=${stockAfterCreate}, pós-cancel=${afterCancel?.stock}`
      );
    }

    // Remove a encomenda de teste para não poluir a base de dados.
    await db.order.delete(testOrder.id);

    return `Stock (${targetProduct.name}) verificado: ${stockBefore} → ${stockAfterCreate} (pedido) → ${afterCancel.stock} (cancelado).`;
  });

  // 10. Notifications Formatting
  await runCheck('qa-10', 'Notificações Angola', 'Templates SMS & WhatsApp para Todos os Eventos', async () => {
    const orders = await db.order.listAll();
    const sampleOrder = orders[0];
    if (!sampleOrder) throw new Error('Nenhuma encomenda encontrada na base de dados');
    const msg = formatOrderNotificationMessage(sampleOrder, 'OUT_FOR_DELIVERY', {
      pharmacyName: sampleOrder.pharmacy?.tradeName || 'Farmácia Parceira',
    });
    if (!msg.sms.includes(sampleOrder.orderNumber) || !msg.whatsapp.includes('CasaFarma')) {
      throw new Error('Formatação de SMS/WhatsApp inválida');
    }
    return `Templates SMS (${msg.sms.length} chars) e WhatsApp validados com o pedido #${sampleOrder.orderNumber}.`;
  });

  return {
    results,
    snapshot: await buildSnapshot(),
  };
}

