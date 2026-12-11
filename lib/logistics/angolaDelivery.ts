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

export const LUANDA_DELIVERY_ZONES: DeliveryZone[] = [
  {
    id: 'luanda-centro',
    name: 'Luanda Centro / Zonas Urbanas',
    province: 'Luanda',
    municipalities: ['Luanda', 'Ingombota', 'Maianga', 'Rangel', 'Sambizanga'],
    districts: [
      'Alvalade',
      'Maianga',
      'Kinaxixi',
      'Maculusso',
      'Mutamba',
      'Cruzeiro',
      'Miramar',
      'Ilha de Luanda',
      'Vila Alice',
      'Bairro Azul',
      'Patrice Lumumba',
      'Bairro Popular',
    ],
    baseFeeAOA: 1000,
    estimatedDeliveryTime: '30 a 60 minutos',
    description: 'Entrega rápida via estafetas credenciados em motorizada.',
  },
  {
    id: 'luanda-talatona',
    name: 'Talatona & Arredores',
    province: 'Luanda',
    municipalities: ['Talatona'],
    districts: [
      'Talatona',
      'Camama',
      'Benfica',
      'Cidade Universitária',
      'Futungo',
      'Lar do Patriota',
      'Condomínios de Talatona',
    ],
    baseFeeAOA: 1500,
    estimatedDeliveryTime: '45 a 90 minutos',
    description: 'Atendimento prioritário na zona sul e anel de condomínios.',
  },
  {
    id: 'luanda-belas',
    name: 'Belas & Centralidade do Kilamba',
    province: 'Luanda',
    municipalities: ['Belas', 'Kilamba Kiaxi'],
    districts: [
      'Centralidade do Kilamba',
      'Nova Vida',
      'Palanca',
      'Golfe 1',
      'Golfe 2',
      'Morro Bento',
      'Ramiros',
      'Barra do Cuanza',
    ],
    baseFeeAOA: 2000,
    estimatedDeliveryTime: '1 a 2 horas',
    description: 'Entrega em centralidades e zonas residenciais expansivas.',
  },
  {
    id: 'luanda-viana',
    name: 'Viana & Polo Industrial',
    province: 'Luanda',
    municipalities: ['Viana'],
    districts: [
      'Vila de Viana',
      'Zango 0',
      'Zango 1',
      'Zango 2',
      'Zango 3',
      'Zango 4',
      'Zango 5',
      'Zango 8000',
      'Estalagem',
      'Kikuxi',
      'Capalanca',
      'Baía',
      'Viana Park',
    ],
    baseFeeAOA: 2500,
    estimatedDeliveryTime: '1h30 a 2h30',
    description: 'Cobertura até ao Zango com embalagem térmica para termolábeis.',
  },
  {
    id: 'luanda-norte',
    name: 'Cacuaco & Cazenga',
    province: 'Luanda',
    municipalities: ['Cacuaco', 'Cazenga', 'Icolo e Bengo'],
    districts: [
      'Vila de Cacuaco',
      'Kikolo',
      'Vidrul',
      'Centralidade do Sequele',
      'Hoji-ya-Henda',
      'Kalawenda',
      'Tala Hadi',
      'Catete',
    ],
    baseFeeAOA: 2200,
    estimatedDeliveryTime: '1h30 a 2h30',
    description: 'Rotas monitoradas pelo eixo da Estrada de Cacuaco e Deolinda Rodrigues.',
  },
];

export const OTHER_PROVINCES = [
  'Bengo',
  'Benguela',
  'Bié',
  'Cabinda',
  'Cuando Cubango',
  'Cuanza Norte',
  'Cuanza Sul',
  'Cunene',
  'Huambo',
  'Huíla',
  'Lunda Norte',
  'Lunda Sul',
  'Malanje',
  'Moxico',
  'Namibe',
  'Uíge',
  'Zaire',
];

export interface DeliveryCalculationResult {
  fee: number;
  formattedFee: string;
  estimatedTime: string;
  zoneName: string;
  zoneDescription: string;
  isStorePickup: boolean;
}

/**
 * Calcula a taxa de entrega em Kwanzas (AOA) de acordo com a província, município e tipo de entrega
 */
export function calculateDeliveryFee(
  province: string,
  municipality: string,
  deliveryType: 'HOME_DELIVERY' | 'STORE_PICKUP',
  zones: readonly DeliveryZone[] = LUANDA_DELIVERY_ZONES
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
      fee: 1500,
      formattedFee: formatKz(1500),
      estimatedTime: '1 a 2 horas',
      zoneName: 'Luanda Geral',
      zoneDescription: 'Entrega padrão para Luanda via estafeta motorizado.',
      isStorePickup: false,
    };
  }

  // Demais províncias de Angola
  return {
    fee: 3500,
    formattedFee: formatKz(3500),
    estimatedTime: '24 a 48 horas úteis',
    zoneName: `Província de ${province || 'Angola'}`,
    zoneDescription: 'Transporte rodoviário ou aéreo expresso com parceiro logístico credenciado.',
    isStorePickup: false,
  };
}

