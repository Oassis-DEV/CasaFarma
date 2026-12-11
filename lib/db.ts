// ==============================================================================
// CasaFarma — Camada de Dados Persistente (PostgreSQL + Prisma)
// ==============================================================================
// Este módulo mantém a interface pública usada por páginas e server actions,
// mas todas as operações passam agora por PostgreSQL. Os dados de demonstração
// são semeados apenas em desenvolvimento (ver `lib/db/seed.ts`).
// ==============================================================================

import type { Prisma } from '@prisma/client';
import { prisma } from './db/client';
import {
  toDbAddress,
  toDbDeliveryZone,
  toDbOrder,
  toDbPharmacyProfile,
  toDbProduct,
  toDbUser,
  toJson,
} from './db/mappers';
import { resetSeedDatabase as resetDemoData } from './db/seed';
import type {
  DbAddress,
  DbDeliveryZone,
  DbOrder,
  DbPharmacyProfile,
  DbProduct,
  DbUser,
  PharmacyOrderStatus,
  PrescriptionStatus,
} from './db/types';
import { dispatchOrderNotification, mapOrderStatusToEvent } from './notifications/orderNotifications';
import type { VerificationStatus } from './auth/constants';

export type {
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
} from './db/types';

// ------------------------------------------------------------------------------
// Normalização de identificadores
// ------------------------------------------------------------------------------

/** Normaliza um telefone angolano para os 9 dígitos nacionais. */
function nationalDigits(identifier: string): string {
  const raw = identifier.replace(/\D/g, '');
  if (raw.startsWith('00244')) return raw.slice(5);
  if (raw.startsWith('244')) return raw.slice(3);
  return raw;
}

// ------------------------------------------------------------------------------
// Repositórios
// ------------------------------------------------------------------------------

export const db = {
  user: {
    async findByEmailOrPhone(identifier: string): Promise<DbUser | null> {
      const email = identifier.trim().toLowerCase();
      const digits = nationalDigits(identifier);
      const where: Prisma.UserWhereInput[] = [
        { email: { equals: email, mode: 'insensitive' } },
      ];
      if (digits.length === 9) {
        where.push({ phone: { endsWith: digits } });
      }

      const user = await prisma.user.findFirst({ where: { OR: where } });
      return user ? toDbUser(user) : null;
    },

    async findById(id: string): Promise<DbUser | null> {
      const user = await prisma.user.findUnique({ where: { id } });
      return user ? toDbUser(user) : null;
    },

    async create(
      user: Omit<DbUser, 'id' | 'createdAt' | 'updatedAt' | 'notifySms' | 'notifyWhatsapp'> & {
        notifySms?: boolean;
        notifyWhatsapp?: boolean;
      }
    ): Promise<DbUser> {
      const created = await prisma.user.create({
        data: {
          email: user.email,
          passwordHash: user.passwordHash,
          fullName: user.fullName,
          phone: user.phone,
          nif: user.nif ?? null,
          role: user.role,
          isActive: user.isActive,
          sessionVersion: user.sessionVersion ?? 0,
          emailVerifiedAt: user.emailVerifiedAt ?? null,
          termsAcceptedAt: user.termsAcceptedAt ?? null,
          termsVersion: user.termsVersion ?? null,
          notifySms: user.notifySms ?? true,
          notifyWhatsapp: user.notifyWhatsapp ?? true,
        },
      });
      return toDbUser(created);
    },

    async update(id: string, data: Partial<DbUser>): Promise<DbUser | null> {
      // Nunca permitir alterar identidade, papel ou credenciais por esta via.
      const update: Prisma.UserUpdateInput = {};
      if (data.email !== undefined) update.email = data.email;
      if (data.fullName !== undefined) update.fullName = data.fullName;
      if (data.phone !== undefined) update.phone = data.phone;
      if (data.nif !== undefined) update.nif = data.nif || null;
      if (data.isActive !== undefined) update.isActive = data.isActive;
      if (data.emailVerifiedAt !== undefined) update.emailVerifiedAt = data.emailVerifiedAt;
      if (data.sessionVersion !== undefined) update.sessionVersion = data.sessionVersion;
      if (data.notifySms !== undefined) update.notifySms = data.notifySms;
      if (data.notifyWhatsapp !== undefined) update.notifyWhatsapp = data.notifyWhatsapp;

      if (Object.keys(update).length === 0) {
        return this.findById(id);
      }

      const exists = await prisma.user.findUnique({ where: { id }, select: { id: true } });
      if (!exists) return null;

      const updated = await prisma.user.update({ where: { id }, data: update });
      return toDbUser(updated);
    },

    /**
     * Atualiza o hash da palavra-passe e incrementa a versão de sessão na mesma
     * escrita atómica. Todos os tokens antigos deixam de ser válidos.
     */
    async changePassword(id: string, passwordHash: string): Promise<DbUser | null> {
      const exists = await prisma.user.findUnique({ where: { id }, select: { id: true } });
      if (!exists) return null;

      const updated = await prisma.user.update({
        where: { id },
        data: {
          passwordHash,
          sessionVersion: { increment: 1 },
        },
      });
      return toDbUser(updated);
    },

    /**
     * Incrementa a versão de sessão, revogando todos os tokens emitidos.
     * Devolve a nova versão ou `null` se a conta não existir.
     */
    async revokeSessions(id: string): Promise<number | null> {
      const exists = await prisma.user.findUnique({ where: { id }, select: { id: true } });
      if (!exists) return null;

      const updated = await prisma.user.update({
        where: { id },
        data: { sessionVersion: { increment: 1 } },
        select: { sessionVersion: true },
      });
      return updated.sessionVersion;
    },

    async countAll(): Promise<number> {
      return prisma.user.count();
    },

    async listAll(): Promise<DbUser[]> {
      const users = await prisma.user.findMany({ orderBy: { createdAt: 'asc' } });
      return users.map(toDbUser);
    },
  },

  address: {
    async listByUser(userId: string): Promise<DbAddress[]> {
      const addresses = await prisma.address.findMany({
        where: { userId },
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
      });
      return addresses.map(toDbAddress);
    },

    async findById(id: string): Promise<DbAddress | null> {
      const address = await prisma.address.findUnique({ where: { id } });
      return address ? toDbAddress(address) : null;
    },

    async create(
      data: Omit<DbAddress, 'id' | 'createdAt' | 'updatedAt'>
    ): Promise<DbAddress> {
      return prisma.$transaction(async (tx) => {
        const existingCount = await tx.address.count({ where: { userId: data.userId } });
        const shouldBeDefault = data.isDefault || existingCount === 0;

        if (shouldBeDefault) {
          await tx.address.updateMany({
            where: { userId: data.userId, isDefault: true },
            data: { isDefault: false },
          });
        }

        const created = await tx.address.create({
          data: {
            userId: data.userId,
            label: data.label ?? null,
            province: data.province,
            municipality: data.municipality,
            districtOrBairro: data.districtOrBairro,
            street: data.street,
            buildingNumber: data.buildingNumber ?? null,
            referencePoint: data.referencePoint,
            latitude: data.latitude ?? null,
            longitude: data.longitude ?? null,
            isDefault: shouldBeDefault,
          },
        });
        return toDbAddress(created);
      });
    },

    async update(
      id: string,
      userId: string,
      data: Partial<Omit<DbAddress, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>
    ): Promise<DbAddress | null> {
      return prisma.$transaction(async (tx) => {
        const existing = await tx.address.findFirst({ where: { id, userId } });
        if (!existing) return null;

        if (data.isDefault === true) {
          await tx.address.updateMany({
            where: { userId, isDefault: true, id: { not: id } },
            data: { isDefault: false },
          });
        }

        const updated = await tx.address.update({
          where: { id },
          data: {
            ...(data.label !== undefined ? { label: data.label || null } : {}),
            ...(data.province !== undefined ? { province: data.province } : {}),
            ...(data.municipality !== undefined ? { municipality: data.municipality } : {}),
            ...(data.districtOrBairro !== undefined
              ? { districtOrBairro: data.districtOrBairro }
              : {}),
            ...(data.street !== undefined ? { street: data.street } : {}),
            ...(data.buildingNumber !== undefined
              ? { buildingNumber: data.buildingNumber || null }
              : {}),
            ...(data.referencePoint !== undefined ? { referencePoint: data.referencePoint } : {}),
            ...(data.isDefault !== undefined ? { isDefault: data.isDefault } : {}),
          },
        });
        return toDbAddress(updated);
      });
    },

    async setDefault(id: string, userId: string): Promise<DbAddress | null> {
      return prisma.$transaction(async (tx) => {
        const existing = await tx.address.findFirst({ where: { id, userId } });
        if (!existing) return null;

        await tx.address.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });

        const updated = await tx.address.update({
          where: { id },
          data: { isDefault: true },
        });
        return toDbAddress(updated);
      });
    },

    async delete(id: string, userId: string): Promise<boolean> {
      return prisma.$transaction(async (tx) => {
        const existing = await tx.address.findFirst({ where: { id, userId } });
        if (!existing) return false;

        await tx.address.delete({ where: { id } });

        if (existing.isDefault) {
          const nextAddress = await tx.address.findFirst({
            where: { userId },
            orderBy: { createdAt: 'desc' },
          });
          if (nextAddress) {
            await tx.address.update({
              where: { id: nextAddress.id },
              data: { isDefault: true },
            });
          }
        }
        return true;
      });
    },
  },

  deliveryZone: {
    async listActive(): Promise<DbDeliveryZone[]> {
      const zones = await prisma.deliveryZone.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      });
      return zones.map(toDbDeliveryZone);
    },

    async listAll(): Promise<DbDeliveryZone[]> {
      const zones = await prisma.deliveryZone.findMany({
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      });
      return zones.map(toDbDeliveryZone);
    },
  },

  pharmacyProfile: {
    async findByUserId(userId: string): Promise<DbPharmacyProfile | null> {
      const profile = await prisma.pharmacyProfile.findUnique({ where: { userId } });
      return profile ? toDbPharmacyProfile(profile) : null;
    },

    async findById(id: string): Promise<DbPharmacyProfile | null> {
      const profile = await prisma.pharmacyProfile.findUnique({ where: { id } });
      return profile ? toDbPharmacyProfile(profile) : null;
    },

    async findByNif(nif: string): Promise<DbPharmacyProfile | null> {
      const profile = await prisma.pharmacyProfile.findUnique({ where: { nif } });
      return profile ? toDbPharmacyProfile(profile) : null;
    },

    async create(
      data: Omit<DbPharmacyProfile, 'id' | 'createdAt' | 'updatedAt'>
    ): Promise<DbPharmacyProfile> {
      const created = await prisma.pharmacyProfile.create({ data });
      return toDbPharmacyProfile(created);
    },

    async updateStatus(
      id: string,
      status: VerificationStatus,
      verifiedById?: string,
      rejectionReason?: string
    ): Promise<DbPharmacyProfile | null> {
      const exists = await prisma.pharmacyProfile.findUnique({ where: { id }, select: { id: true } });
      if (!exists) return null;

      const updated = await prisma.pharmacyProfile.update({
        where: { id },
        data: {
          statusVerificacao: status,
          verifiedAt: new Date(),
          ...(verifiedById ? { verifiedById } : {}),
          ...(status === 'APPROVED'
            ? { rejectionReason: null }
            : rejectionReason
              ? { rejectionReason }
              : {}),
        },
      });
      return toDbPharmacyProfile(updated);
    },

    async listAll(): Promise<DbPharmacyProfile[]> {
      const profiles = await prisma.pharmacyProfile.findMany({ orderBy: { createdAt: 'asc' } });
      return profiles.map(toDbPharmacyProfile);
    },

    async listPending(): Promise<DbPharmacyProfile[]> {
      const profiles = await prisma.pharmacyProfile.findMany({
        where: { statusVerificacao: 'PENDING' },
        orderBy: { createdAt: 'asc' },
      });
      return profiles.map(toDbPharmacyProfile);
    },
  },

  product: {
    async findById(id: string): Promise<DbProduct | null> {
      const product = await prisma.product.findUnique({ where: { id } });
      return product ? toDbProduct(product) : null;
    },

    async listByPharmacy(pharmacyId: string): Promise<DbProduct[]> {
      const products = await prisma.product.findMany({
        where: { pharmacyId },
        orderBy: { createdAt: 'asc' },
      });
      return products.map(toDbProduct);
    },

    async create(data: Omit<DbProduct, 'id'>): Promise<DbProduct> {
      const created = await prisma.product.create({ data });
      return toDbProduct(created);
    },

    async update(id: string, data: Partial<DbProduct>): Promise<DbProduct | null> {
      const update: Prisma.ProductUpdateInput = {};
      if (data.name !== undefined) update.name = data.name;
      if (data.activeIngredient !== undefined) update.activeIngredient = data.activeIngredient;
      if (data.dosage !== undefined) update.dosage = data.dosage;
      if (data.presentation !== undefined) update.presentation = data.presentation;
      if (data.description !== undefined) update.description = data.description || null;
      if (data.category !== undefined) update.category = data.category;
      if (data.price !== undefined) update.price = data.price;
      if (data.stock !== undefined) update.stock = data.stock;
      if (data.requiresPrescription !== undefined) {
        update.requiresPrescription = data.requiresPrescription;
      }
      if (data.imageUrl !== undefined) update.imageUrl = data.imageUrl;
      if (data.isActive !== undefined) update.isActive = data.isActive;

      if (Object.keys(update).length === 0) {
        return this.findById(id);
      }

      const exists = await prisma.product.findUnique({ where: { id }, select: { id: true } });
      if (!exists) return null;

      const updated = await prisma.product.update({ where: { id }, data: update });
      return toDbProduct(updated);
    },

    /**
     * Decrementa stock de forma atómica. O `WHERE stock >= quantity` é avaliado
     * pela própria base de dados, pelo que pedidos concorrentes não conseguem
     * sobrevender o mesmo produto.
     */
    async decrementStock(id: string, quantity: number): Promise<boolean> {
      if (!Number.isInteger(quantity) || quantity <= 0) return false;

      const result = await prisma.product.updateMany({
        where: { id, isActive: true, stock: { gte: quantity } },
        data: { stock: { decrement: quantity } },
      });
      return result.count === 1;
    },

    /** Repõe stock de forma atómica (usado em rollback de checkout). */
    async incrementStock(id: string, quantity: number): Promise<boolean> {
      if (!Number.isInteger(quantity) || quantity <= 0) return false;

      const result = await prisma.product.updateMany({
        where: { id },
        data: { stock: { increment: quantity } },
      });
      return result.count === 1;
    },

    async delete(id: string): Promise<boolean> {
      const result = await prisma.product.deleteMany({ where: { id } });
      return result.count === 1;
    },

    async listActiveWithPharmacy(): Promise<
      (DbProduct & { pharmacy: DbPharmacyProfile })[]
    > {
      const products = await prisma.product.findMany({
        where: { isActive: true, pharmacy: { statusVerificacao: 'APPROVED' } },
        include: { pharmacy: true },
        orderBy: { createdAt: 'asc' },
      });
      return products.map((product) => ({
        ...toDbProduct(product),
        pharmacy: toDbPharmacyProfile(product.pharmacy),
      }));
    },

    async findByIdWithPharmacy(
      id: string
    ): Promise<(DbProduct & { pharmacy: DbPharmacyProfile }) | null> {
      const product = await prisma.product.findFirst({
        where: { id, isActive: true, pharmacy: { statusVerificacao: 'APPROVED' } },
        include: { pharmacy: true },
      });
      if (!product) return null;
      return {
        ...toDbProduct(product),
        pharmacy: toDbPharmacyProfile(product.pharmacy),
      };
    },

    async countByPharmacy(pharmacyId: string): Promise<number> {
      return prisma.product.count({ where: { pharmacyId } });
    },

    async countAll(): Promise<number> {
      return prisma.product.count();
    },

    async listAll(): Promise<DbProduct[]> {
      const products = await prisma.product.findMany({ orderBy: { createdAt: 'asc' } });
      return products.map(toDbProduct);
    },
  },

  order: {
    async listAll(): Promise<(DbOrder & { pharmacy?: DbPharmacyProfile })[]> {
      const orders = await prisma.order.findMany({
        include: { items: true, pharmacy: true },
        orderBy: { createdAt: 'desc' },
      });
      return orders.map((order) => ({
        ...toDbOrder(order),
        pharmacy: toDbPharmacyProfile(order.pharmacy),
      }));
    },

    async existsByOrderNumber(orderNumber: string): Promise<boolean> {
      const count = await prisma.order.count({ where: { orderNumber } });
      return count > 0;
    },

    async delete(id: string): Promise<boolean> {
      const result = await prisma.order.deleteMany({ where: { id } });
      return result.count === 1;
    },

    async listByPharmacy(pharmacyId: string): Promise<DbOrder[]> {
      const orders = await prisma.order.findMany({
        where: { pharmacyId },
        include: { items: true },
        orderBy: { createdAt: 'desc' },
      });
      return orders.map(toDbOrder);
    },

    async listByCustomer(
      customerId: string
    ): Promise<(DbOrder & { pharmacy?: DbPharmacyProfile })[]> {
      const orders = await prisma.order.findMany({
        where: { customerId },
        include: { items: true, pharmacy: true },
        orderBy: { createdAt: 'desc' },
      });
      return orders.map((order) => ({
        ...toDbOrder(order),
        pharmacy: toDbPharmacyProfile(order.pharmacy),
      }));
    },

    async findById(id: string): Promise<DbOrder | null> {
      const order = await prisma.order.findUnique({
        where: { id },
        include: { items: true },
      });
      return order ? toDbOrder(order) : null;
    },

    async findByIdWithDetails(
      id: string
    ): Promise<(DbOrder & { pharmacy?: DbPharmacyProfile }) | null> {
      const order = await prisma.order.findUnique({
        where: { id },
        include: { items: true, pharmacy: true },
      });
      if (!order) return null;
      return {
        ...toDbOrder(order),
        pharmacy: toDbPharmacyProfile(order.pharmacy),
      };
    },

    async updateStatus(
      id: string,
      status: PharmacyOrderStatus,
      options?: {
        reason?: string;
        updatedBy?: string;
        prescription?: {
          status: PrescriptionStatus;
          validatedBy: string;
          validatedAt: Date;
          rejectionReason: string | null;
        };
        trackingEntry?: {
          status: PharmacyOrderStatus;
          label: string;
          timestamp: Date;
          description: string;
        };
      }
    ): Promise<DbOrder | null> {
      return prisma.$transaction(async (tx) => {
        // Bloqueia a linha para impedir transições concorrentes (ex.: dois
        // cancelamentos a repor stock duas vezes).
        const locked = await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM "orders" WHERE id = ${id} FOR UPDATE
        `;
        if (locked.length === 0) return null;

        const row = await tx.order.findUnique({
          where: { id },
          include: { items: true },
        });
        if (!row) return null;

        const order = toDbOrder(row);
        const previousStatus = order.status;
        const now = new Date();

        const statusLabels: Record<
          PharmacyOrderStatus,
          { label: string; desc: string }
        > = {
          PENDING: {
            label: 'Pedido Pendente',
            desc: 'Aguardando validação da farmácia e conferência da receita médica.',
          },
          PREPARING: {
            label: 'Confirmado pela Farmácia',
            desc: 'Medicamentos validados pelo Farmacêutico RT e a serem separados.',
          },
          READY_FOR_DELIVERY: {
            label:
              order.deliveryType === 'STORE_PICKUP'
                ? 'Pronto para Levantamento'
                : 'Em Rota de Entrega',
            desc:
              order.deliveryType === 'STORE_PICKUP'
                ? 'A sua encomenda já pode ser levantada no balcão da farmácia.'
                : 'Estafeta credenciado em rota de entrega para a sua morada.',
          },
          COMPLETED: {
            label: 'Entregue / Concluído',
            desc: 'Medicamentos entregues ao utente em conformidade com as normas sanitárias.',
          },
          CANCELLED: {
            label: 'Pedido Cancelado',
            desc: options?.reason || 'Pedido cancelado e stock de medicamentos reposto.',
          },
        };

        const trackingHistory = order.trackingHistory ?? [];
        if (options?.trackingEntry) {
          trackingHistory.push(options.trackingEntry);
        }
        trackingHistory.push({
          status,
          label: statusLabels[status]?.label || status,
          timestamp: now,
          description: statusLabels[status]?.desc || '',
        });

        let cancellationReason = order.cancellationReason;
        let cancelledAt = order.cancelledAt;
        const paymentDetails = order.paymentDetails;
        let refundedAt = row.refundedAt;
        let refundNote = row.refundNote;

        if (status === 'CANCELLED' && previousStatus !== 'CANCELLED') {
          cancellationReason = options?.reason || 'Cancelado';
          cancelledAt = now;

          for (const item of order.items) {
            await tx.product.updateMany({
              where: { id: item.productId },
              data: { stock: { increment: item.quantity } },
            });
          }

          if (paymentDetails?.isPaid && !paymentDetails.refundedAt) {
            refundedAt = now;
            refundNote =
              options?.reason || 'Reembolso registado após o cancelamento da encomenda.';
            paymentDetails.refundedAt = now;
            paymentDetails.refundNote = refundNote;
          }
        }

        let notifications = order.notificationsLog ?? [];
        try {
          const [pharmacy, customer] = await Promise.all([
            tx.pharmacyProfile.findUnique({ where: { id: order.pharmacyId } }),
            tx.user.findUnique({
              where: { id: order.customerId },
              select: { notifySms: true, notifyWhatsapp: true },
            }),
          ]);
          const created = await dispatchOrderNotification(
            {
              ...order,
              status,
              trackingHistory,
              paymentDetails,
            },
            mapOrderStatusToEvent(status),
            {
              pharmacyName: pharmacy?.tradeName,
              cancellationReason: options?.reason,
              preferences: customer
                ? { sms: customer.notifySms, whatsapp: customer.notifyWhatsapp }
                : undefined,
            }
          );
          notifications = [...notifications, ...created];
        } catch {
          // Notificação não deve quebrar a transação.
        }

        const updated = await tx.order.update({
          where: { id },
          data: {
            status,
            trackingHistory: toJson(trackingHistory),
            notificationsLog: notifications.length > 0 ? toJson(notifications) : undefined,
            cancellationReason: cancellationReason ?? null,
            cancelledAt: cancelledAt ?? null,
            paymentDetails: paymentDetails ? toJson(paymentDetails) : undefined,
            isPaid: paymentDetails?.isPaid ?? row.isPaid,
            paidAt: paymentDetails?.paidAt ?? row.paidAt,
            refundedAt,
            refundNote,
            prescriptionStatus: options?.prescription?.status,
            prescriptionValidatedBy: options?.prescription?.validatedBy,
            prescriptionValidatedAt: options?.prescription?.validatedAt,
            prescriptionRejectionReason: options?.prescription?.rejectionReason,
          },
          include: { items: true },
        });

        return toDbOrder(updated);
      });
    },

    async cancelOrder(
      id: string,
      reason: string
    ): Promise<{ success: boolean; error?: string; order?: DbOrder }> {
      const order = await this.findById(id);
      if (!order) {
        return { success: false, error: 'Pedido não encontrado.' };
      }
      if (order.status === 'COMPLETED') {
        return {
          success: false,
          error: 'Não é possível cancelar uma encomenda que já foi entregue.',
        };
      }
      if (order.status === 'CANCELLED') {
        return { success: false, error: 'Esta encomenda já se encontra cancelada.' };
      }

      const updated = await this.updateStatus(id, 'CANCELLED', { reason });
      return { success: true, order: updated || undefined };
    },

    async confirmPayment(id: string): Promise<DbOrder | null> {
      return prisma.$transaction(async (tx) => {
        const row = await tx.order.findUnique({ where: { id }, include: { items: true } });
        if (!row) return null;

        const order = toDbOrder(row);
        const now = new Date();
        const paymentDetails = order.paymentDetails ?? {
          method: 'MULTICAIXA_EXPRESS',
          methodLabel: 'Multicaixa Express',
          amount: order.totalAmount,
          currency: 'AOA',
          isPaid: true,
          paidAt: now,
        };

        paymentDetails.isPaid = true;
        paymentDetails.paidAt = now;

        const updated = await tx.order.update({
          where: { id },
          data: {
            paymentDetails: toJson(paymentDetails),
            isPaid: true,
            paidAt: now,
          },
          include: { items: true },
        });
        return toDbOrder(updated);
      });
    },

    /**
     * Regista o reembolso de uma encomenda paga que foi cancelada.
     */
    async registerRefund(id: string, note: string): Promise<DbOrder | null> {
      return prisma.$transaction(async (tx) => {
        const row = await tx.order.findUnique({ where: { id }, include: { items: true } });
        if (!row || !row.isPaid) return null;

        const order = toDbOrder(row);
        const now = new Date();
        const paymentDetails = order.paymentDetails ?? {
          method: row.paymentMethod,
          methodLabel: row.paymentMethod,
          amount: order.totalAmount,
          currency: 'AOA' as const,
          isPaid: true,
        };
        paymentDetails.refundedAt = now;
        paymentDetails.refundNote = note;

        const updated = await tx.order.update({
          where: { id },
          data: {
            paymentDetails: toJson(paymentDetails),
            refundedAt: now,
            refundNote: note,
          },
          include: { items: true },
        });
        return toDbOrder(updated);
      });
    },

    async validatePrescription(
      id: string,
      decision: 'APPROVED' | 'REJECTED',
      validatedBy: string,
      reason?: string
    ): Promise<DbOrder | null> {
      const order = await this.findById(id);
      if (!order) return null;

      const now = new Date();
      const rejectionReason =
        decision === 'REJECTED'
          ? reason || 'Receita médica inválida, expirada ou ilegível.'
          : null;

      const prescription = {
        status: decision as PrescriptionStatus,
        validatedBy,
        validatedAt: now,
        rejectionReason,
      };

      if (decision === 'APPROVED') {
        const trackingEntry = {
          status: order.status,
          label: 'Receita Médica Validada (OFA)',
          timestamp: now,
          description: `Prescrição médica conferida e aprovada por ${validatedBy}.`,
        };

        // A aprovação que desbloqueia a preparação e o registo da receita são
        // uma única transação: nunca fica uma receita aprovada sem o estado
        // correspondente (nem o contrário).
        if (order.status === 'PENDING') {
          return this.updateStatus(id, 'PREPARING', {
            updatedBy: validatedBy,
            prescription,
            trackingEntry,
          });
        }

        const trackingHistory = [...(order.trackingHistory ?? []), trackingEntry];
        const updated = await prisma.order.update({
          where: { id },
          data: {
            prescriptionStatus: prescription.status,
            prescriptionValidatedBy: prescription.validatedBy,
            prescriptionValidatedAt: prescription.validatedAt,
            prescriptionRejectionReason: prescription.rejectionReason,
            trackingHistory: toJson(trackingHistory),
          },
          include: { items: true },
        });
        return toDbOrder(updated);
      }

      return this.updateStatus(id, 'CANCELLED', {
        reason: `Receita médica rejeitada pelo Farmacêutico RT (${validatedBy}): ${rejectionReason}`,
        updatedBy: validatedBy,
        prescription,
      });
    },

    async create(
      data: Omit<DbOrder, 'id' | 'createdAt' | 'updatedAt'>
    ): Promise<DbOrder> {
      const now = new Date();
      const trackingHistory: DbOrder['trackingHistory'] = data.trackingHistory || [
        {
          status: data.status || 'PENDING',
          label: 'Pedido Recebido',
          timestamp: now,
          description:
            'A sua encomenda foi registada com sucesso na plataforma CasaFarma.',
        },
      ];

      const payment = data.paymentDetails;

      const created = await prisma.order.create({
        data: {
          orderNumber: data.orderNumber,
          customerId: data.customerId,
          customerName: data.customerName,
          customerPhone: data.customerPhone,
          pharmacyId: data.pharmacyId,
          status: data.status,
          requiresPrescription: data.requiresPrescription,
          prescriptionUrl: data.prescriptionUrl ?? null,
          prescriptionStatus: (data.prescriptionStatus ??
            'NOT_REQUIRED') as Prisma.OrderCreateInput['prescriptionStatus'],
          prescriptionValidatedBy: data.prescriptionValidatedBy ?? null,
          prescriptionValidatedAt: data.prescriptionValidatedAt ?? null,
          prescriptionRejectionReason: data.prescriptionRejectionReason ?? null,
          subtotal: data.subtotal,
          deliveryFee: data.deliveryFee,
          totalAmount: data.totalAmount,
          deliveryType: data.deliveryType,
          shippingProvince: data.shippingProvince,
          shippingMunicipality: data.shippingMunicipality,
          shippingDistrict: data.shippingDistrict,
          shippingStreet: data.shippingStreet,
          shippingReferencePoint: data.shippingReferencePoint,
          paymentMethod: data.paymentMethod as Prisma.OrderCreateInput['paymentMethod'],
          paymentDetails: payment ? toJson(payment) : undefined,
          isPaid: payment?.isPaid ?? false,
          paidAt: payment?.paidAt ?? null,
          refundedAt: payment?.refundedAt ?? null,
          refundNote: payment?.refundNote ?? null,
          trackingHistory: toJson(trackingHistory),
          items: {
            create: data.items.map((item) => ({
              id: item.id,
              productId: item.productId,
              productName: item.productName,
              dosage: item.dosage,
              presentation: item.presentation,
              unitPrice: item.unitPrice,
              quantity: item.quantity,
              requiresPrescription: item.requiresPrescription,
              subtotal: item.subtotal,
            })),
          },
        },
        include: { items: true },
      });

      let order = toDbOrder(created);

      try {
        const [pharmacy, customer] = await Promise.all([
          prisma.pharmacyProfile.findUnique({ where: { id: order.pharmacyId } }),
          prisma.user.findUnique({
            where: { id: order.customerId },
            select: { notifySms: true, notifyWhatsapp: true },
          }),
        ]);
        const notifications = await dispatchOrderNotification(order, 'ORDER_CREATED', {
          pharmacyName: pharmacy?.tradeName,
          preferences: customer
            ? { sms: customer.notifySms, whatsapp: customer.notifyWhatsapp }
            : undefined,
        });
        if (notifications.length > 0) {
          const updated = await prisma.order.update({
            where: { id: order.id },
            data: { notificationsLog: toJson(notifications) },
            include: { items: true },
          });
          order = toDbOrder(updated);
        }
      } catch {
        // Notificação não deve impedir a criação da encomenda.
      }

      return order;
    },
  },
};

/** Reinicia a base de dados para os dados de demonstração (QA e testes). */
export async function resetSeedDatabase(): Promise<void> {
  await resetDemoData();
}
