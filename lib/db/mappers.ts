// ==============================================================================
// CasaFarma — Conversão entre linhas Prisma e tipos de domínio
// ==============================================================================
// Prisma devolve `Decimal` para dinheiro e `JsonValue` para snapshots. A UI e as
// server actions continuam a trabalhar com `number` e com datas reais.
// ==============================================================================

import type {
  Address,
  DeliveryZone,
  Order,
  OrderItem,
  PharmacyProfile,
  Prisma,
  Product,
  User,
} from '@prisma/client';
import type { UserRole, VerificationStatus } from '@/lib/auth/constants';
import type {
  AngolaPaymentDetails,
  AngolaPaymentMethod,
} from '@/lib/payments/angolaPayments';
import type { OrderNotificationRecord } from '@/lib/notifications/orderNotifications';
import type {
  DbAddress,
  DbDeliveryZone,
  DbOrder,
  DbOrderItem,
  DbPharmacyProfile,
  DbProduct,
  DbUser,
  OrderTrackingStep,
  PharmacyOrderStatus,
  PrescriptionStatus,
} from './types';

function parseDate(value: unknown): Date | undefined {
  if (value instanceof Date) return value;
  if (typeof value === 'string' || typeof value === 'number') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date;
  }
  return undefined;
}

/** Serializa um objeto de domínio para JSON aceite pelo Prisma (datas → ISO). */
export function toJson(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined) return undefined;
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

export function toDbUser(row: User): DbUser {
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.passwordHash,
    fullName: row.fullName,
    phone: row.phone,
    nif: row.nif ?? undefined,
    role: row.role as UserRole,
    isActive: row.isActive,
    sessionVersion: row.sessionVersion,
    emailVerifiedAt: row.emailVerifiedAt ?? undefined,
    termsAcceptedAt: row.termsAcceptedAt ?? undefined,
    termsVersion: row.termsVersion ?? undefined,
    notifySms: row.notifySms,
    notifyWhatsapp: row.notifyWhatsapp,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toStringArray(value: Prisma.JsonValue | null): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

export function toDbAddress(row: Address): DbAddress {
  return {
    id: row.id,
    userId: row.userId,
    label: row.label ?? undefined,
    province: row.province,
    municipality: row.municipality,
    districtOrBairro: row.districtOrBairro,
    street: row.street,
    buildingNumber: row.buildingNumber ?? undefined,
    referencePoint: row.referencePoint,
    latitude: row.latitude ?? undefined,
    longitude: row.longitude ?? undefined,
    isDefault: row.isDefault,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function toDbDeliveryZone(row: DeliveryZone): DbDeliveryZone {
  return {
    id: row.id,
    name: row.name,
    province: row.province,
    municipalities: toStringArray(row.municipalities),
    districts: toStringArray(row.districts),
    baseFeeAOA: row.baseFeeAOA.toNumber(),
    estimatedDeliveryTime: row.estimatedDeliveryTime,
    description: row.description,
    isActive: row.isActive,
    sortOrder: row.sortOrder,
  };
}

export function toDbPharmacyProfile(row: PharmacyProfile): DbPharmacyProfile {
  return {
    id: row.id,
    userId: row.userId,
    tradeName: row.tradeName,
    legalName: row.legalName,
    nif: row.nif,
    alvaraComercialNumber: row.alvaraComercialNumber,
    alvaraComercialUrl: row.alvaraComercialUrl,
    licencaMinsaNumber: row.licencaMinsaNumber,
    licencaMinsaUrl: row.licencaMinsaUrl,
    responsavelTecnico: row.responsavelTecnico,
    carteiraProfissional: row.carteiraProfissional,
    statusVerificacao: row.statusVerificacao as VerificationStatus,
    rejectionReason: row.rejectionReason ?? undefined,
    verifiedAt: row.verifiedAt ?? undefined,
    verifiedById: row.verifiedById ?? undefined,
    province: row.province,
    municipality: row.municipality,
    districtOrBairro: row.districtOrBairro,
    street: row.street,
    referencePoint: row.referencePoint,
    contactPhone: row.contactPhone,
    contactEmail: row.contactEmail,
    isOpen: row.isOpen,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function toDbProduct(row: Product): DbProduct {
  return {
    id: row.id,
    pharmacyId: row.pharmacyId,
    name: row.name,
    activeIngredient: row.activeIngredient,
    dosage: row.dosage,
    presentation: row.presentation,
    description: row.description ?? undefined,
    category: row.category,
    price: row.price.toNumber(),
    stock: row.stock,
    requiresPrescription: row.requiresPrescription,
    imageUrl: row.imageUrl,
    isActive: row.isActive,
  };
}

function toDbOrderItem(row: OrderItem): DbOrderItem {
  return {
    id: row.id,
    orderId: row.orderId,
    productId: row.productId,
    productName: row.productName,
    dosage: row.dosage,
    presentation: row.presentation,
    unitPrice: row.unitPrice.toNumber(),
    quantity: row.quantity,
    requiresPrescription: row.requiresPrescription,
    subtotal: row.subtotal.toNumber(),
  };
}

function reviveTrackingHistory(value: Prisma.JsonValue | null): OrderTrackingStep[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.flatMap((step) => {
    if (!step || typeof step !== 'object' || Array.isArray(step)) return [];
    const record = step as Record<string, unknown>;
    const status = record.status;
    if (typeof status !== 'string') return [];
    return [{
      status: status as PharmacyOrderStatus,
      label: typeof record.label === 'string' ? record.label : status,
      timestamp: parseDate(record.timestamp) ?? new Date(0),
      description: typeof record.description === 'string' ? record.description : '',
    }];
  });
}

function reviveNotifications(value: Prisma.JsonValue | null): OrderNotificationRecord[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return [];
    const record = entry as Record<string, unknown>;
    const sentAt = parseDate(record.sentAt);
    if (!sentAt || typeof record.id !== 'string') return [];
    return [{ ...(record as unknown as OrderNotificationRecord), sentAt }];
  });
}

function revivePaymentDetails(
  value: Prisma.JsonValue | null,
  row: Pick<Order, 'isPaid' | 'paidAt' | 'refundedAt' | 'refundNote' | 'totalAmount' | 'paymentMethod'>
): AngolaPaymentDetails | undefined {
  const base =
    value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : undefined;

  if (!base && !row.isPaid) return undefined;

  return {
    ...(base ?? {}),
    method: ((base?.method as string | undefined) ?? row.paymentMethod) as AngolaPaymentMethod,
    methodLabel:
      (typeof base?.methodLabel === 'string' ? base.methodLabel : undefined) ?? row.paymentMethod,
    amount:
      typeof base?.amount === 'number' ? base.amount : row.totalAmount.toNumber(),
    currency: 'AOA',
    isPaid: row.isPaid,
    paidAt: row.paidAt ?? parseDate(base?.paidAt),
    refundedAt: row.refundedAt ?? parseDate(base?.refundedAt),
    refundNote: row.refundNote ?? (typeof base?.refundNote === 'string' ? base.refundNote : undefined),
    referenceExpiresAt: parseDate(base?.referenceExpiresAt),
  } as AngolaPaymentDetails;
}

export function toDbOrder(row: Order & { items: OrderItem[] }): DbOrder {
  return {
    id: row.id,
    orderNumber: row.orderNumber,
    customerId: row.customerId,
    customerName: row.customerName,
    customerPhone: row.customerPhone,
    pharmacyId: row.pharmacyId,
    status: row.status as PharmacyOrderStatus,
    requiresPrescription: row.requiresPrescription,
    prescriptionUrl: row.prescriptionUrl ?? undefined,
    prescriptionStatus:
      row.prescriptionStatus === 'NOT_REQUIRED'
        ? undefined
        : (row.prescriptionStatus as PrescriptionStatus),
    prescriptionValidatedBy: row.prescriptionValidatedBy ?? undefined,
    prescriptionValidatedAt: row.prescriptionValidatedAt ?? undefined,
    prescriptionRejectionReason: row.prescriptionRejectionReason ?? undefined,
    subtotal: row.subtotal.toNumber(),
    deliveryFee: row.deliveryFee.toNumber(),
    totalAmount: row.totalAmount.toNumber(),
    deliveryType: row.deliveryType,
    shippingProvince: row.shippingProvince,
    shippingMunicipality: row.shippingMunicipality,
    shippingDistrict: row.shippingDistrict,
    shippingStreet: row.shippingStreet,
    shippingReferencePoint: row.shippingReferencePoint,
    paymentMethod: row.paymentMethod,
    paymentDetails: revivePaymentDetails(row.paymentDetails, row),
    trackingHistory: reviveTrackingHistory(row.trackingHistory),
    notificationsLog: reviveNotifications(row.notificationsLog),
    cancellationReason: row.cancellationReason ?? undefined,
    cancelledAt: row.cancelledAt ?? undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    items: row.items.map(toDbOrderItem),
  };
}
