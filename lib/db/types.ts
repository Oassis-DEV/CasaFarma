// ==============================================================================
// CasaFarma — Tipos de Domínio da Camada de Dados
// ==============================================================================
// Estes tipos são a interface pública consumida por páginas e server actions.
// As linhas Prisma são convertidas para estes tipos em `lib/db/mappers.ts`.
// ==============================================================================

import type { UserRole, VerificationStatus } from '@/lib/auth/constants';
import type { AngolaPaymentDetails } from '@/lib/payments/angolaPayments';
import type { OrderNotificationRecord } from '@/lib/notifications/orderNotifications';

export interface DbUser {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  phone: string;
  nif?: string;
  role: UserRole;
  isActive: boolean;
  /** Incrementado para invalidar todas as sessões emitidas. */
  sessionVersion?: number;
  emailVerifiedAt?: Date;
  termsAcceptedAt?: Date;
  termsVersion?: string;
  notifySms: boolean;
  notifyWhatsapp: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface DbAddress {
  id: string;
  userId: string;
  label?: string;
  province: string;
  municipality: string;
  districtOrBairro: string;
  street: string;
  buildingNumber?: string;
  referencePoint: string;
  latitude?: number;
  longitude?: number;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface DbDeliveryZone {
  id: string;
  name: string;
  province: string;
  municipalities: string[];
  districts: string[];
  baseFeeAOA: number;
  estimatedDeliveryTime: string;
  description: string;
  isActive: boolean;
  sortOrder: number;
}

export interface DbPharmacyProfile {
  id: string;
  userId: string;
  tradeName: string;
  legalName: string;
  nif: string;
  alvaraComercialNumber: string;
  alvaraComercialUrl: string;
  licencaMinsaNumber: string;
  licencaMinsaUrl: string;
  responsavelTecnico: string;
  carteiraProfissional: string;
  statusVerificacao: VerificationStatus;
  rejectionReason?: string;
  verifiedAt?: Date;
  verifiedById?: string;
  province: string;
  municipality: string;
  districtOrBairro: string;
  street: string;
  referencePoint: string;
  contactPhone: string;
  contactEmail: string;
  isOpen: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface DbProduct {
  id: string;
  pharmacyId: string;
  name: string;
  activeIngredient: string;
  dosage: string;
  presentation: string;
  description?: string;
  category: string;
  price: number;
  stock: number;
  requiresPrescription: boolean;
  imageUrl: string;
  isActive: boolean;
}

export type PharmacyOrderStatus =
  | 'PENDING'
  | 'PREPARING'
  | 'READY_FOR_DELIVERY'
  | 'COMPLETED'
  | 'CANCELLED';

export interface DbOrderItem {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  dosage: string;
  presentation: string;
  unitPrice: number;
  quantity: number;
  requiresPrescription: boolean;
  subtotal: number;
}

export interface OrderTrackingStep {
  status: PharmacyOrderStatus;
  label: string;
  timestamp: Date;
  description: string;
}

export type PrescriptionStatus = 'PENDING_VALIDATION' | 'APPROVED' | 'REJECTED';

export interface DbOrder {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  pharmacyId: string;
  status: PharmacyOrderStatus;
  requiresPrescription: boolean;
  prescriptionUrl?: string;
  prescriptionStatus?: PrescriptionStatus;
  prescriptionValidatedBy?: string;
  prescriptionValidatedAt?: Date;
  prescriptionRejectionReason?: string;
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  deliveryType: 'HOME_DELIVERY' | 'STORE_PICKUP';
  shippingProvince: string;
  shippingMunicipality: string;
  shippingDistrict: string;
  shippingStreet: string;
  shippingReferencePoint: string;
  paymentMethod: string;
  paymentDetails?: AngolaPaymentDetails;
  trackingHistory?: OrderTrackingStep[];
  notificationsLog?: OrderNotificationRecord[];
  cancellationReason?: string;
  cancelledAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  items: DbOrderItem[];
}
