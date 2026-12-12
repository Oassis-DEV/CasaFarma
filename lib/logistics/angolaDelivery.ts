// ==============================================================================
// CasaFarma - Logística e Cálculo de Entrega para Angola
// Foco inicial em Luanda (Zonas Centrais, Talatona, Belas, Viana, Cacuaco) e Províncias
// ==============================================================================

import { formatKz } from '../utils/format';

export interface DeliveryZone {
  id: string;
  name: string;
  province: string;
  municipalities: string[];
  districts: string[];
  baseFeeAOA: number;
  estimatedDeliveryTime: string;
  description: string;
}

// As zonas de entrega são dados operacionais: vivem na tabela `delivery_zones`
// e são carregadas por `db.deliveryZone`. O array estático que existia aqui foi
// movido para o seed (`lib/db/demoData.ts`), pelo que nenhuma página calcula
// taxas com dados hardcoded.

/** Taxa aplicada a Luanda quando o município não corresponde a uma zona. */
const LUANDA_DEFAULT_FEE_AOA = 1500;
/** Taxa aplicada às restantes províncias (transporte interprovincial). */
const PROVINCE_DEFAULT_FEE_AOA = 3500;

export interface DeliveryCalculationResult {
  fee: number;
  formattedFee: string;
  estimatedTime: string;
  zoneName: string;
  zoneDescription: string;
  isStorePickup: boolean;
}

/**
 * Calcula a taxa de entrega em Kwanzas (AOA) de acordo com a província,
 * município e tipo de entrega. As zonas têm de ser carregadas da base de dados
 * (`db.deliveryZone.listActive()`); não existe fallback para dados estáticos.
 */
export function calculateDeliveryFee(
  province: string,
  municipality: string,
  deliveryType: 'HOME_DELIVERY' | 'STORE_PICKUP',
  zones: readonly DeliveryZone[]
): DeliveryCalculationResult {
  if (deliveryType === 'STORE_PICKUP') {
    return {
      fee: 0,
      formattedFee: 'Grátis (0,00 Kz)',
      estimatedTime: 'Pronto em 30 min no balcão',
      zoneName: 'Click & Collect (Levantamento na Farmácia)',
      zoneDescription: 'Apresente o seu código de pedido e documento no balcão da farmácia.',
      isStorePickup: true,
    };
  }

  const cleanProvince = (province || '').trim().toLowerCase();
  const cleanMunicipality = (municipality || '').trim().toLowerCase();

  // Caso seja Luanda, procurar pela zona específica. Um município vazio não
  // deve corresponder a nenhuma zona (o `includes('')` casaria com tudo).
  if (cleanProvince === 'luanda' && cleanMunicipality) {
    for (const zone of zones) {
      const matchMun = zone.municipalities.some((m) =>
        cleanMunicipality.includes(m.toLowerCase()) || m.toLowerCase().includes(cleanMunicipality)
      );
      const matchDistrict = zone.districts.some((d) =>
        cleanMunicipality.includes(d.toLowerCase()) || d.toLowerCase().includes(cleanMunicipality)
      );

      if (matchMun || matchDistrict) {
        return {
          fee: zone.baseFeeAOA,
          formattedFee: formatKz(zone.baseFeeAOA),
          estimatedTime: zone.estimatedDeliveryTime,
          zoneName: zone.name,
          zoneDescription: zone.description,
          isStorePickup: false,
        };
      }
    }
  }

  if (cleanProvince === 'luanda') {
    // Default Luanda se não bater com zona específica ou se o município vier vazio
    return {
      fee: LUANDA_DEFAULT_FEE_AOA,
      formattedFee: formatKz(LUANDA_DEFAULT_FEE_AOA),
      estimatedTime: '1 a 2 horas',
      zoneName: 'Luanda Geral',
      zoneDescription: 'Entrega padrão para Luanda via estafeta motorizado.',
      isStorePickup: false,
    };
  }

  // Demais províncias de Angola
  return {
    fee: PROVINCE_DEFAULT_FEE_AOA,
    formattedFee: formatKz(PROVINCE_DEFAULT_FEE_AOA),
    estimatedTime: '24 a 48 horas úteis',
    zoneName: `Província de ${province || 'Angola'}`,
    zoneDescription: 'Transporte rodoviário ou aéreo expresso com parceiro logístico credenciado.',
    isStorePickup: false,
  };
}
