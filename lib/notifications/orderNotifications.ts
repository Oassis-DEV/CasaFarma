// ==============================================================================
// CasaFarma - Sistema de Notificações de Encomendas (SMS / WhatsApp Business API)
// Simulação com templates padronizados para o mercado angolano (Unitel / Africell / Movicel)
// ==============================================================================

import type { DbOrder, PharmacyOrderStatus } from '@/lib/db';

export type NotificationChannel = 'SMS' | 'WHATSAPP';

export interface OrderNotificationRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  channel: NotificationChannel;
  recipientPhone: string;
  recipientName: string;
  status: 'SENT' | 'FAILED';
  event: 'ORDER_CREATED' | 'ORDER_CONFIRMED' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED';
  message: string;
  sentAt: Date;
}

/**
 * Cria os textos de notificação contextualizados em português angolano
 */
export function formatOrderNotificationMessage(
  order: DbOrder,
  event: OrderNotificationRecord['event'],
  extraDetails?: { pharmacyName?: string; cancellationReason?: string }
): { sms: string; whatsapp: string } {
  const pharm = extraDetails?.pharmacyName || 'Farmácia Parceira';
  const totalFmt = `${order.totalAmount.toLocaleString('pt-AO', { minimumFractionDigits: 2 })} Kz`;

  switch (event) {
    case 'ORDER_CREATED':
      return {
        sms: `CasaFarma: Pedido #${order.orderNumber} registado! Total: ${totalFmt}. Acompanhe em casafarma.ao/orders/${order.id}`,
        whatsapp: `🇦🇴 *CasaFarma Angola - Pedido Registado*\n\nOlá *${order.customerName}*,\nO seu pedido *#${order.orderNumber}* foi recebido com sucesso!\n\n📍 Destino: ${order.shippingMunicipality || 'Luanda'}, ${order.shippingProvince}\n💰 Total: *${totalFmt}*\n🏥 Farmácia: *${pharm}*\n\n${order.requiresPrescription ? '📋 _A sua receita médica está em análise pelo Farmacêutico RT._\n' : ''}Acompanhe o estado da entrega em tempo real no nosso portal.`,
      };

    case 'ORDER_CONFIRMED':
      return {
        sms: `CasaFarma: Pedido #${order.orderNumber} confirmado pela ${pharm}. Medicamentos a serem separados.`,
        whatsapp: `✅ *CasaFarma - Pedido Confirmado pela Farmácia*\n\nOlá *${order.customerName}*,\nA *${pharm}* validou os seus medicamentos e está a preparar a sua encomenda.\n\n📦 *Pedido:* #${order.orderNumber}\n${order.requiresPrescription ? '🩺 *Receita Médica:* Validada pelo Responsável Técnico (OFA).\n' : ''}Em breve o estafeta iniciará a rota de entrega!`,
      };

    case 'OUT_FOR_DELIVERY':
      return {
        sms: order.deliveryType === 'STORE_PICKUP'
          ? `CasaFarma: Pedido #${order.orderNumber} pronto para levantamento no balcão da ${pharm}.`
          : `CasaFarma: O estafeta já saiu com o seu pedido #${order.orderNumber}. Mantenha o telemóvel por perto!`,
        whatsapp: order.deliveryType === 'STORE_PICKUP'
          ? `🏪 *CasaFarma - Pronto para Levantamento*\n\nOlá *${order.customerName}*,\nO seu pedido *#${order.orderNumber}* já está embalado e disponível para levantamento no balcão da *${pharm}*.\n\n📍 Endereço de Levantamento: Consulte no seu painel de pedidos.`
          : `🏍️ *CasaFarma - Pedido em Rota de Entrega*\n\nOlá *${order.customerName}*,\nO nosso estafeta credenciado iniciou a rota de entrega para a morada informada:\n\n📍 *Endereço:* ${order.shippingStreet}, ${order.shippingMunicipality} (${order.shippingProvince})\n📞 *Contacto:* ${order.customerPhone}\n\nPor favor, mantenha o telemóvel atento para atender a chamada do entregador!`,
      };

    case 'DELIVERED':
      return {
        sms: `CasaFarma: Pedido #${order.orderNumber} entregue com sucesso! Obrigado por confiar na saúde regulada de Angola.`,
        whatsapp: `🎉 *CasaFarma - Pedido Entregue!*\n\nOlá *${order.customerName}*,\nConfirmamos a entrega do pedido *#${order.orderNumber}* com sucesso.\n\nObrigado por utilizar a *CasaFarma*, a rede que zela pela integridade dos medicamentos e pelas diretrizes do MINSA em Angola.\n\nDesejamos-lhe rápidas melhoras! 💊`,
      };

    case 'CANCELLED':
      return {
        sms: `CasaFarma: Pedido #${order.orderNumber} cancelado. Motivo: ${extraDetails?.cancellationReason || 'Solicitado pelo utilizador'}. O stock foi reposto.`,
        whatsapp: `⚠️ *CasaFarma - Pedido Cancelado*\n\nOlá *${order.customerName}*,\nO seu pedido *#${order.orderNumber}* foi cancelado.\n\nMotivo: _${extraDetails?.cancellationReason || 'Cancelamento solicitado pelo utilizador'}_.\nO stock dos medicamentos foi automaticamente reposto no catálogo da farmácia.`,
      };
  }
}

export interface NotificationChannelPreferences {
  sms: boolean;
  whatsapp: boolean;
}

/**
 * Simula o envio de SMS e WhatsApp e grava no log do pedido, respeitando
 * as preferências de notificação do utente (opt-in por canal).
 */
export async function dispatchOrderNotification(
  order: DbOrder,
  event: OrderNotificationRecord['event'],
  extraDetails?: {
    pharmacyName?: string;
    cancellationReason?: string;
    preferences?: NotificationChannelPreferences;
  }
): Promise<OrderNotificationRecord[]> {
  const prefs = extraDetails?.preferences ?? { sms: true, whatsapp: true };
  if (!prefs.sms && !prefs.whatsapp) {
    return [];
  }

  const { sms, whatsapp } = formatOrderNotificationMessage(order, event, extraDetails);
  const notifications: OrderNotificationRecord[] = [];
  const now = new Date();

  if (prefs.sms) {
    notifications.push({
      id: `notif-sms-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      channel: 'SMS',
      recipientPhone: order.customerPhone,
      recipientName: order.customerName,
      status: 'SENT',
      event,
      message: sms,
      sentAt: now,
    });
  }

  if (prefs.whatsapp) {
    notifications.push({
      id: `notif-wa-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      channel: 'WHATSAPP',
      recipientPhone: order.customerPhone,
      recipientName: order.customerName,
      status: 'SENT',
      event,
      message: whatsapp,
      sentAt: now,
    });
  }

  // Em ambiente de produção, aqui chamaria a API da Unitel/Twilio/Infobip/WhatsApp Cloud API
  return notifications;
}

/**
 * Converte o status da farmácia para o evento correspondente de notificação
 */
export function mapOrderStatusToEvent(status: PharmacyOrderStatus): OrderNotificationRecord['event'] {
  switch (status) {
    case 'PENDING':
      return 'ORDER_CREATED';
    case 'PREPARING':
      return 'ORDER_CONFIRMED';
    case 'READY_FOR_DELIVERY':
      return 'OUT_FOR_DELIVERY';
    case 'COMPLETED':
      return 'DELIVERED';
    case 'CANCELLED':
      return 'CANCELLED';
  }
}

