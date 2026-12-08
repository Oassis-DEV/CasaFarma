// ==============================================================================
// CasaFarma - Módulo de Pagamentos Adaptado a Angola (EMIS / MCX Express / TPA)
// Fornece geração de referências EMIS, simulação MCX Express e contra-entrega
// ==============================================================================

export type AngolaPaymentMethod =
  | 'MULTICAIXA_EXPRESS' // Envio de push notification para telemóvel associado ao MCX
  | 'MULTICAIXA_REFERENCE' // Pagamento por referência no ATM ou Multicaixa Express
  | 'CASH_ON_DELIVERY' // Pagamento em numerário no ato da entrega (com indicação de troco)
  | 'POS_ON_DELIVERY' // TPA (Terminal de Pagamento Automático móvel no ato da entrega)
  | 'BANK_TRANSFER'; // Transferência bancária imediata com comprovativo

export interface AngolaPaymentDetails {
  method: AngolaPaymentMethod;
  methodLabel: string;
  amount: number;
  currency: 'AOA';
  isPaid: boolean;
  paidAt?: Date;
  refundedAt?: Date;
  refundNote?: string;

  // Campos específicos de Multicaixa Referência (EMIS)
  entity?: string;
  reference?: string;
  referenceExpiresAt?: Date;

  // Campos específicos de Multicaixa Express por Telemóvel
  mcxPhone?: string;
  mcxPushStatus?: 'PENDING_USER_CONFIRMATION' | 'APPROVED' | 'EXPIRED' | 'REJECTED';

  // Campos específicos de Pagamento Contra-entrega
  needsChangeFor?: number;
  changeAmount?: number;
  deliveryPaymentNote?: string;

  // Coordenadas bancárias para transferência (CasaFarma Oficial)
  bankDetails?: {
    bankName: string;
    accountHolder: string;
    iban: string;
  };
}

const CASAFARMA_EMIS_ENTITY = '00123'; // Código de Entidade EMIS oficial fictício

/**
 * Gera os dados de pagamento estruturados de acordo com o método selecionado
 */
export function generateAngolaPaymentDetails(
  method: string,
  amount: number,
  options?: {
    customerPhone?: string;
    needsChangeFor?: number;
    notes?: string;
  }
): AngolaPaymentDetails {
  const cleanPhone = (options?.customerPhone || '').replace(/\s+/g, '');

  if (method === 'MULTICAIXA_EXPRESS') {
    return {
      method: 'MULTICAIXA_EXPRESS',
      methodLabel: 'Multicaixa Express (Telemóvel)',
      amount,
      currency: 'AOA',
      isPaid: false,
      mcxPhone: cleanPhone || '+244923000000',
      mcxPushStatus: 'PENDING_USER_CONFIRMATION',
      entity: CASAFARMA_EMIS_ENTITY,
      reference: generateEmisReference(),
      referenceExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24h
    };
  }

  if (method === 'MULTICAIXA_REFERENCE') {
    return {
      method: 'MULTICAIXA_REFERENCE',
      methodLabel: 'Pagamento por Referência (ATM / MCX)',
      amount,
      currency: 'AOA',
      isPaid: false,
      entity: CASAFARMA_EMIS_ENTITY,
      reference: generateEmisReference(),
      referenceExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    };
  }

  if (method === 'CASH_ON_DELIVERY') {
    const changeRequested = options?.needsChangeFor && options.needsChangeFor > amount ? options.needsChangeFor : undefined;
    const changeDiff = changeRequested ? changeRequested - amount : undefined;

    return {
      method: 'CASH_ON_DELIVERY',
      methodLabel: 'Pagamento Contra-entrega (Dinheiro Vivo)',
      amount,
      currency: 'AOA',
      isPaid: false,
      needsChangeFor: changeRequested,
      changeAmount: changeDiff,
      deliveryPaymentNote: changeRequested
        ? `Cliente pagará com nota de ${changeRequested.toLocaleString('pt-AO')} Kz. Levar troco de ${changeDiff?.toLocaleString('pt-AO')} Kz.`
        : 'Pagamento em dinheiro com valor exato no ato da entrega.',
    };
  }

  if (method === 'POS_ON_DELIVERY') {
    return {
      method: 'POS_ON_DELIVERY',
      methodLabel: 'Pagamento no TPA no ato da Entrega',
      amount,
      currency: 'AOA',
      isPaid: false,
      deliveryPaymentNote: 'O estafeta levará um terminal de pagamento automático (TPA móvel compatível com cartão Multicaixa).',
    };
  }

  // BANK_TRANSFER padrão
  return {
    method: 'BANK_TRANSFER',
    methodLabel: 'Transferência Bancária Imediata',
    amount,
    currency: 'AOA',
    isPaid: false,
    bankDetails: {
      bankName: 'Banco Angolano de Investimentos (BAI)',
      accountHolder: 'CasaFarma Saúde & Tecnologia Lda.',
      iban: 'AO06.0040.0000.1234.5678.9012.3',
    },
    deliveryPaymentNote: 'Apresentar comprovativo bancário digital ou físico ao estafeta no ato da entrega.',
  };
}

/**
 * Gera uma referência EMIS de 9 dígitos formatada no padrão angolano (ex: 842 190 321)
 */
function generateEmisReference(): string {
  const part1 = Math.floor(100 + Math.random() * 900);
  const part2 = Math.floor(100 + Math.random() * 900);
  const part3 = Math.floor(100 + Math.random() * 900);
  return `${part1} ${part2} ${part3}`;
}

