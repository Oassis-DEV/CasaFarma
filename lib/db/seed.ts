// ==============================================================================
// CasaFarma — Dados de Demonstração (seed)
// ==============================================================================
// Este ficheiro, em conjunto com `demoData.ts`, é a única fonte de dados de
// demonstração. É usado por:
//   - `prisma/seed.ts` (setup explícito: `bun run db:seed`)
//   - `resetSeedDatabase()` no painel de QA.
//
// NUNCA deve ser executado em produção: o login expõe estas credenciais.
// ==============================================================================

import type { Prisma } from '@prisma/client';
import { hashPassword } from '@/lib/auth/crypto';
import { TERMS_VERSION } from '@/lib/legal';
import { DEMO_DELIVERY_ZONES } from './demoData';
import { prisma } from './client';
import type { OrderTrackingStep } from './types';

const SEED_REFERENCE_MS = Date.parse('2026-12-05T09:00:00.000Z');
const daysAgo = (days: number) => new Date(SEED_REFERENCE_MS - days * 24 * 60 * 60 * 1000);
const hoursAgo = (hours: number) => new Date(SEED_REFERENCE_MS - hours * 60 * 60 * 1000);
const minutesAgo = (minutes: number) => new Date(SEED_REFERENCE_MS - minutes * 60 * 1000);

const ADMIN_ID = 'admin-user-01';
const APPROVED_PHARM_ID = 'pharm-profile-approved-01';
const TALATONA_PHARM_ID = 'pharm-profile-approved-02';

export async function seedDatabase(): Promise<void> {
  const [adminHash, pharmacyHash, customerHash] = await Promise.all([
    hashPassword('AdminCasaFarma2026!'),
    hashPassword('Farmacia2026!'),
    hashPassword('Utente2026!'),
  ]);

  const users: Prisma.UserUncheckedCreateInput[] = [
    {
      id: ADMIN_ID,
      email: 'admin@casafarma.ao',
      passwordHash: adminHash,
      fullName: 'Dr. Auditor MINSA / Admin CasaFarma',
      phone: '+244923000001',
      nif: '0054321980',
      role: 'ADMIN',
      isActive: true,
    },
    {
      id: 'pharm-owner-approved-01',
      email: 'central.luanda@casafarma.ao',
      passwordHash: pharmacyHash,
      fullName: 'Dra. Esperança Manuel (RT)',
      phone: '+244923111222',
      nif: '5412345678',
      role: 'PHARMACY_OWNER',
      isActive: true,
    },
    {
      id: 'pharm-owner-approved-02',
      email: 'talatona.saude@casafarma.ao',
      passwordHash: pharmacyHash,
      fullName: 'Dr. Lucas Quaresma (RT)',
      phone: '+244923888999',
      nif: '5409876543',
      role: 'PHARMACY_OWNER',
      isActive: true,
    },
    {
      id: 'pharm-owner-pending-02',
      email: 'viana.vida@casafarma.ao',
      passwordHash: pharmacyHash,
      fullName: 'Dr. António Bento',
      phone: '+244944333444',
      nif: '5499887766',
      role: 'PHARMACY_OWNER',
      isActive: true,
    },
    {
      id: 'pharm-owner-pending-03',
      email: 'benguela.central@casafarma.ao',
      passwordHash: pharmacyHash,
      fullName: 'Dra. Catarina Kalufe',
      phone: '+244922119988',
      nif: '5477665544',
      role: 'PHARMACY_OWNER',
      isActive: true,
      createdAt: daysAgo(2),
      updatedAt: daysAgo(2),
    },
    {
      id: 'pharm-owner-rejected-04',
      email: 'huambo.bemestar@casafarma.ao',
      passwordHash: pharmacyHash,
      fullName: 'Dr. Tomás Chipenda',
      phone: '+244911447700',
      nif: '5433221100',
      role: 'PHARMACY_OWNER',
      isActive: true,
      createdAt: daysAgo(5),
      updatedAt: daysAgo(4),
    },
    {
      id: 'customer-user-01',
      email: 'utente@casafarma.ao',
      passwordHash: customerHash,
      fullName: 'Manuel Domingos de Sousa',
      phone: '+244933555666',
      nif: '0087654321',
      role: 'CUSTOMER',
      isActive: true,
      notifySms: true,
      notifyWhatsapp: true,
    },
    {
      id: 'cust-02',
      email: 'ana.santos@exemplo.ao',
      passwordHash: customerHash,
      fullName: 'Dra. Ana Paula dos Santos',
      phone: '+244923444555',
      nif: '0099000011',
      role: 'CUSTOMER',
      isActive: true,
      notifySms: true,
      notifyWhatsapp: false,
    },
    {
      id: 'cust-03',
      email: 'joao.kiala@exemplo.ao',
      passwordHash: customerHash,
      fullName: 'João Baptista Kiala',
      phone: '+244912777888',
      nif: '0099000022',
      role: 'CUSTOMER',
      isActive: true,
    },
    {
      id: 'cust-04',
      email: 'teresa.silva@exemplo.ao',
      passwordHash: customerHash,
      fullName: 'Teresa de Jesus Silva',
      phone: '+244944888999',
      nif: '0099000033',
      role: 'CUSTOMER',
      isActive: true,
    },
  ];

  const seededTermsAcceptedAt = new Date('2026-01-15T00:00:00.000Z');
  const seededTermsVersion = TERMS_VERSION;

  for (const user of users) {
    const { id, ...rest } = user;
    await prisma.user.upsert({
      where: { id },
      update: {
        ...rest,
        termsAcceptedAt: seededTermsAcceptedAt,
        termsVersion: seededTermsVersion,
      },
      create: {
        ...user,
        termsAcceptedAt: user.termsAcceptedAt ?? seededTermsAcceptedAt,
        termsVersion: user.termsVersion ?? seededTermsVersion,
      },
    });
  }

  for (const [index, zone] of DEMO_DELIVERY_ZONES.entries()) {
    await prisma.deliveryZone.upsert({
      where: { id: zone.id },
      update: {
        name: zone.name,
        province: zone.province,
        municipalities: zone.municipalities,
        districts: zone.districts,
        baseFeeAOA: zone.baseFeeAOA,
        estimatedDeliveryTime: zone.estimatedDeliveryTime,
        description: zone.description,
        isActive: true,
        sortOrder: index + 1,
      },
      create: {
        id: zone.id,
        name: zone.name,
        province: zone.province,
        municipalities: zone.municipalities,
        districts: zone.districts,
        baseFeeAOA: zone.baseFeeAOA,
        estimatedDeliveryTime: zone.estimatedDeliveryTime,
        description: zone.description,
        isActive: true,
        sortOrder: index + 1,
      },
    });
  }

  const addresses: Prisma.AddressUncheckedCreateInput[] = [
    {
      id: 'addr-cust-01-casa',
      userId: 'customer-user-01',
      label: 'Casa',
      province: 'Luanda',
      municipality: 'Maianga',
      districtOrBairro: 'Maianga',
      street: 'Rua 4 de Fevereiro, Edifício Marginal nº 14',
      buildingNumber: 'Apt. 3B',
      referencePoint: 'Próximo ao Porto de Luanda',
      isDefault: true,
    },
    {
      id: 'addr-cust-01-trabalho',
      userId: 'customer-user-01',
      label: 'Trabalho',
      province: 'Luanda',
      municipality: 'Talatona',
      districtOrBairro: 'Talatona',
      street: 'Via S8, Edifício Luanda Sul Business, Bloco B',
      buildingNumber: 'Piso 2',
      referencePoint: 'Junto à Cidade Financeira',
      isDefault: false,
    },
    {
      id: 'addr-cust-02-casa',
      userId: 'cust-02',
      label: 'Residência',
      province: 'Luanda',
      municipality: 'Kilamba Kiaxi',
      districtOrBairro: 'Nova Vida',
      street: 'Rua 28, Casa 124',
      referencePoint: 'Junto à Farmácia Popular',
      isDefault: true,
    },
  ];

  for (const address of addresses) {
    const { id, ...rest } = address;
    await prisma.address.upsert({
      where: { id },
      update: rest,
      create: address,
    });
  }

  const pharmacies: Prisma.PharmacyProfileUncheckedCreateInput[] = [
    {
      id: APPROVED_PHARM_ID,
      userId: 'pharm-owner-approved-01',
      tradeName: 'Farmácia Central de Luanda',
      legalName: 'Central Farma Sociedade Unipessoal Lda.',
      nif: '5412345678',
      alvaraComercialNumber: 'ALV-LUA-2024-8841',
      alvaraComercialUrl: 'https://docs.casafarma.ao/alvaras/central_luanda.pdf',
      licencaMinsaNumber: 'MINSA-ARMED-2023-049',
      licencaMinsaUrl: 'https://docs.casafarma.ao/licencas/minsa_central_luanda.pdf',
      responsavelTecnico: 'Dra. Esperança Manuel',
      carteiraProfissional: 'OFA-1482-AO',
      statusVerificacao: 'APPROVED',
      verifiedAt: new Date(),
      verifiedById: ADMIN_ID,
      province: 'Luanda',
      municipality: 'Luanda',
      districtOrBairro: 'Maianga',
      street: 'Avenida 4 de Fevereiro, Marginal',
      referencePoint: 'Próximo ao Porto de Luanda',
      contactPhone: '+244923111222',
      contactEmail: 'central.luanda@casafarma.ao',
      isOpen: true,
    },
    {
      id: TALATONA_PHARM_ID,
      userId: 'pharm-owner-approved-02',
      tradeName: 'Farmácia Talatona Saúde',
      legalName: 'Talatona Farma Comercial S.A.',
      nif: '5409876543',
      alvaraComercialNumber: 'ALV-TAL-2024-3310',
      alvaraComercialUrl: 'https://docs.casafarma.ao/alvaras/talatona_saude.pdf',
      licencaMinsaNumber: 'MINSA-ARMED-2024-TAL-082',
      licencaMinsaUrl: 'https://docs.casafarma.ao/licencas/minsa_talatona_saude.pdf',
      responsavelTecnico: 'Dr. Lucas Quaresma',
      carteiraProfissional: 'OFA-1950-AO',
      statusVerificacao: 'APPROVED',
      verifiedAt: new Date(),
      verifiedById: ADMIN_ID,
      province: 'Luanda',
      municipality: 'Talatona',
      districtOrBairro: 'Talatona',
      street: 'Estrada do Futungo, Centro Comercial Belas',
      referencePoint: 'Próximo à Cidade Financeira',
      contactPhone: '+244923888999',
      contactEmail: 'talatona.saude@casafarma.ao',
      isOpen: true,
    },
    {
      id: 'pharm-profile-pending-02',
      userId: 'pharm-owner-pending-02',
      tradeName: 'Farmácia Viana Vida',
      legalName: 'Viana Medicamentos & Saúde Comercial Lda.',
      nif: '5499887766',
      alvaraComercialNumber: 'ALV-VIA-2025-1029',
      alvaraComercialUrl: 'https://docs.casafarma.ao/alvaras/viana_vida.pdf',
      licencaMinsaNumber: 'MINSA-ARMED-2025-SUB-89',
      licencaMinsaUrl: 'https://docs.casafarma.ao/licencas/minsa_viana_vida.pdf',
      responsavelTecnico: 'Dr. António Bento',
      carteiraProfissional: 'OFA-2309-AO',
      statusVerificacao: 'PENDING',
      province: 'Luanda',
      municipality: 'Viana',
      districtOrBairro: 'Vila de Viana',
      street: 'Estrada de Catete, km 14',
      referencePoint: 'Em frente à paragem da Regedoria',
      contactPhone: '+244944333444',
      contactEmail: 'viana.vida@casafarma.ao',
      isOpen: true,
    },
    {
      id: 'pharm-profile-pending-03',
      userId: 'pharm-owner-pending-03',
      tradeName: 'Farmácia Benguela Central',
      legalName: 'Kalufe & Filhos Farmacêutica Lda.',
      nif: '5477665544',
      alvaraComercialNumber: 'ALV-BEN-2025-0012',
      alvaraComercialUrl: 'https://docs.casafarma.ao/alvaras/benguela_central.pdf',
      licencaMinsaNumber: 'MINSA-ARMED-2025-BEN-014',
      licencaMinsaUrl: 'https://docs.casafarma.ao/licencas/minsa_benguela_central.pdf',
      responsavelTecnico: 'Dra. Catarina Kalufe',
      carteiraProfissional: 'OFA-3312-AO',
      statusVerificacao: 'PENDING',
      province: 'Benguela',
      municipality: 'Benguela',
      districtOrBairro: 'Zona Comercial',
      street: 'Largo da Peça, Edifício Acácias',
      referencePoint: 'Junto ao Banco BAI',
      contactPhone: '+244922119988',
      contactEmail: 'benguela.central@casafarma.ao',
      isOpen: true,
      createdAt: daysAgo(2),
      updatedAt: daysAgo(2),
    },
    {
      id: 'pharm-profile-rejected-04',
      userId: 'pharm-owner-rejected-04',
      tradeName: 'Farmácia Huambo Bem-Estar',
      legalName: 'Planalto Central Medicamentos Lda.',
      nif: '5433221100',
      alvaraComercialNumber: 'ALV-HUA-2023-9910',
      alvaraComercialUrl: 'https://docs.casafarma.ao/alvaras/huambo_bemestar.pdf',
      licencaMinsaNumber: 'MINSA-ARMED-2022-EXP-08',
      licencaMinsaUrl: 'https://docs.casafarma.ao/licencas/minsa_huambo_bemestar.pdf',
      responsavelTecnico: 'Dr. Tomás Chipenda',
      carteiraProfissional: 'OFA-0994-AO',
      statusVerificacao: 'REJECTED',
      rejectionReason:
        'Cópia da Licença do MINSA com prazo de validade expirado e sem comprovativo de renovação sanitária da ARMED.',
      verifiedAt: daysAgo(4),
      verifiedById: ADMIN_ID,
      province: 'Huambo',
      municipality: 'Huambo',
      districtOrBairro: 'Cidade Alta',
      street: 'Avenida Norton de Matos',
      referencePoint: 'Próximo ao Hospital Geral do Huambo',
      contactPhone: '+244911447700',
      contactEmail: 'huambo.bemestar@casafarma.ao',
      isOpen: false,
      createdAt: daysAgo(5),
      updatedAt: daysAgo(4),
    },
  ];

  for (const pharmacy of pharmacies) {
    const { id, ...rest } = pharmacy;
    await prisma.pharmacyProfile.upsert({
      where: { id },
      update: rest,
      create: pharmacy,
    });
  }

  const products: Prisma.ProductUncheckedCreateInput[] = [
    {
      id: 'prod-01',
      pharmacyId: APPROVED_PHARM_ID,
      name: 'Coartem 20/120mg',
      activeIngredient: 'Arteméter + Lumefantrina',
      dosage: '20 mg / 120 mg',
      presentation: '24 Comprimidos',
      description: 'Tratamento de primeira linha para malária não complicada por P. falciparum.',
      category: 'Antimaláricos',
      price: 4500.0,
      stock: 80,
      requiresPrescription: true,
      imageUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600',
      isActive: true,
    },
    {
      id: 'prod-02',
      pharmacyId: APPROVED_PHARM_ID,
      name: 'Paracetamol 500mg Farma',
      activeIngredient: 'Paracetamol',
      dosage: '500 mg',
      presentation: '20 Comprimidos efervescentes',
      description: 'Analgésico e antipirético indicado para dores e febre.',
      category: 'Analgésicos e Antipiréticos',
      price: 1200.0,
      stock: 250,
      requiresPrescription: false,
      imageUrl: 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=600',
      isActive: true,
    },
    {
      id: 'prod-03',
      pharmacyId: APPROVED_PHARM_ID,
      name: 'Amoxicilina + Ácido Clavulânico 875/125mg',
      activeIngredient: 'Amoxicilina + Clavulanato de Potássio',
      dosage: '875 mg / 125 mg',
      presentation: '12 Comprimidos revestidos',
      description:
        'Antibiótico de largo espetro para infeções bacterianas respiratórias e urinárias.',
      category: 'Antibióticos',
      price: 6800.0,
      stock: 8,
      requiresPrescription: true,
      imageUrl: 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=600',
      isActive: true,
    },
    {
      id: 'prod-04',
      pharmacyId: APPROVED_PHARM_ID,
      name: 'Ibuprofeno 400mg Farma',
      activeIngredient: 'Ibuprofeno',
      dosage: '400 mg',
      presentation: '30 Comprimidos',
      description:
        'Anti-inflamatório não esteroide (AINE) para alívio de dor, inflamação e febre.',
      category: 'Analgésicos e Anti-inflamatórios',
      price: 1800.0,
      stock: 95,
      requiresPrescription: false,
      imageUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600',
      isActive: true,
    },
    {
      id: 'prod-05',
      pharmacyId: APPROVED_PHARM_ID,
      name: 'Omeprazol 20mg Farma',
      activeIngredient: 'Omeprazol',
      dosage: '20 mg',
      presentation: '28 Cápsulas gastro-resistentes',
      description: 'Inibidor da bomba de protões para refluxo gastroesofágico e úlceras.',
      category: 'Aparelho Digestivo',
      price: 2400.0,
      stock: 12,
      requiresPrescription: false,
      imageUrl: 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=600',
      isActive: true,
    },
    {
      id: 'prod-06',
      pharmacyId: APPROVED_PHARM_ID,
      name: 'Ciprofloxacina 500mg Farma',
      activeIngredient: 'Cloridrato de Ciprofloxacina',
      dosage: '500 mg',
      presentation: '10 Comprimidos revestidos',
      description: 'Quinolona antibacteriana indicada para infeções severas.',
      category: 'Antibióticos',
      price: 3200.0,
      stock: 4,
      requiresPrescription: true,
      imageUrl: 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=600',
      isActive: true,
    },
    {
      id: 'prod-07',
      pharmacyId: APPROVED_PHARM_ID,
      name: 'Vitamina C 1000mg + Zinco',
      activeIngredient: 'Ácido Ascórbico + Zinco',
      dosage: '1000 mg / 10 mg',
      presentation: '20 Comprimidos efervescentes',
      description: 'Reforço do sistema imunitário e ação antioxidante.',
      category: 'Suplementos e Vitaminas',
      price: 3500.0,
      stock: 110,
      requiresPrescription: false,
      imageUrl: 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=600',
      isActive: true,
    },
    {
      id: 'prod-08',
      pharmacyId: TALATONA_PHARM_ID,
      name: 'Doliprane 1000mg',
      activeIngredient: 'Paracetamol (Acetaminofeno)',
      dosage: '1000 mg',
      presentation: '8 Comprimidos',
      description: 'Analgésico e antipirético de ação rápida para dores intensas e cefaleias.',
      category: 'Analgésicos e Antipiréticos',
      price: 2100.0,
      stock: 45,
      requiresPrescription: false,
      imageUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600',
      isActive: true,
    },
    {
      id: 'prod-09',
      pharmacyId: TALATONA_PHARM_ID,
      name: 'Coartem Dispersível 20/120mg Pediátrico',
      activeIngredient: 'Arteméter + Lumefantrina',
      dosage: '20 mg / 120 mg',
      presentation: '18 Comprimidos dispersíveis',
      description:
        'Tratamento de primeira linha da malária aguda não complicada em lactentes e crianças.',
      category: 'Antimaláricos',
      price: 4900.0,
      stock: 30,
      requiresPrescription: true,
      imageUrl: 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=600',
      isActive: true,
    },
    {
      id: 'prod-10',
      pharmacyId: TALATONA_PHARM_ID,
      name: 'Amoxicilina 500mg Farma',
      activeIngredient: 'Amoxicilina Tri-hidratada',
      dosage: '500 mg',
      presentation: '20 Cápsulas',
      description:
        'Penicilina bactericida para infeções otorrinolaringológicas e respiratórias.',
      category: 'Antibióticos',
      price: 3800.0,
      stock: 60,
      requiresPrescription: true,
      imageUrl: 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=600',
      isActive: true,
    },
    {
      id: 'prod-11',
      pharmacyId: TALATONA_PHARM_ID,
      name: 'Aerius 5mg (Desloratadina)',
      activeIngredient: 'Desloratadina',
      dosage: '5 mg',
      presentation: '20 Comprimidos revestidos',
      description: 'Anti-histamínico antialérgico de 2ª geração, não sedativo.',
      category: 'Aparelho Respiratório',
      price: 5200.0,
      stock: 25,
      requiresPrescription: false,
      imageUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600',
      isActive: true,
    },
    {
      id: 'prod-12',
      pharmacyId: TALATONA_PHARM_ID,
      name: 'Soro Fisiológico 0.9% 500ml',
      activeIngredient: 'Cloreto de Sódio 0,9%',
      dosage: '9 mg/ml',
      presentation: 'Frasco 500ml',
      description: 'Solução isotónica para hidratação, lavagem nasal e de feridas.',
      category: 'Primeiros Socorros e Curativos',
      price: 950.0,
      stock: 150,
      requiresPrescription: false,
      imageUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600',
      isActive: true,
    },
  ];

  for (const product of products) {
    const { id, ...rest } = product;
    await prisma.product.upsert({
      where: { id },
      update: rest,
      create: product,
    });
  }

  const orders: SeedOrder[] = [
    {
      id: 'ord-001',
      orderNumber: 'CF-AO-2026-00492',
      customerId: 'customer-user-01',
      customerName: 'Manuel Domingos de Sousa',
      customerPhone: '+244933555666',
      pharmacyId: APPROVED_PHARM_ID,
      status: 'PREPARING',
      requiresPrescription: true,
      prescriptionUrl:
        'https://docs.casafarma.ao/receitas/receita_manuel_sousa_coartem.pdf',
      prescriptionStatus: 'APPROVED',
      subtotal: 5700.0,
      deliveryFee: 1500.0,
      totalAmount: 7200.0,
      deliveryType: 'HOME_DELIVERY',
      shippingProvince: 'Luanda',
      shippingMunicipality: 'Luanda',
      shippingDistrict: 'Maianga',
      shippingStreet: 'Rua 4 de Fevereiro, Edifício Marginal nº 14',
      shippingReferencePoint: 'Próximo ao Porto de Luanda',
      paymentMethod: 'MULTICAIXA_EXPRESS',
      paymentDetails: {
        method: 'MULTICAIXA_EXPRESS',
        methodLabel: 'Multicaixa Express (Telemóvel)',
        amount: 7200.0,
        currency: 'AOA',
        isPaid: true,
        paidAt: hoursAgo(2.5),
        mcxPhone: '+244933555666',
        mcxPushStatus: 'APPROVED',
        entity: '00123',
        reference: '849 203 118',
      },
      trackingHistory: [
        {
          status: 'PENDING',
          label: 'Pedido Recebido',
          timestamp: hoursAgo(3),
          description: 'Pedido registado e pagamento confirmado via Multicaixa Express.',
        },
        {
          status: 'PREPARING',
          label: 'Receita Validada & Em Separação',
          timestamp: hoursAgo(1),
          description:
            'A Farmacêutica Dra. Esperança Manuel (OFA-1482-AO) validou a receita de Coartem e os itens estão em separação.',
        },
      ],
      createdAt: hoursAgo(3),
      updatedAt: hoursAgo(1),
      items: [
        {
          id: 'item-001-a',
          productId: 'prod-01',
          productName: 'Coartem 20/120mg',
          dosage: '20 mg / 120 mg',
          presentation: '24 Comprimidos',
          unitPrice: 4500.0,
          quantity: 1,
          requiresPrescription: true,
          subtotal: 4500.0,
        },
        {
          id: 'item-001-b',
          productId: 'prod-02',
          productName: 'Paracetamol 500mg Farma',
          dosage: '500 mg',
          presentation: '20 Comprimidos efervescentes',
          unitPrice: 1200.0,
          quantity: 1,
          requiresPrescription: false,
          subtotal: 1200.0,
        },
      ],
    },
    {
      id: 'ord-002',
      orderNumber: 'CF-AO-2026-00518',
      customerId: 'cust-02',
      customerName: 'Dra. Ana Paula dos Santos',
      customerPhone: '+244923444555',
      pharmacyId: APPROVED_PHARM_ID,
      status: 'PENDING',
      requiresPrescription: true,
      prescriptionUrl:
        'https://docs.casafarma.ao/receitas/receita_ana_ciprofloxacina.pdf',
      prescriptionStatus: 'PENDING_VALIDATION',
      subtotal: 6400.0,
      deliveryFee: 1500.0,
      totalAmount: 7900.0,
      deliveryType: 'HOME_DELIVERY',
      shippingProvince: 'Luanda',
      shippingMunicipality: 'Kilamba Kiaxi',
      shippingDistrict: 'Nova Vida',
      shippingStreet: 'Rua 28, Casa 124',
      shippingReferencePoint: 'Junto à Farmácia Popular',
      paymentMethod: 'MULTICAIXA_EXPRESS',
      createdAt: minutesAgo(45),
      updatedAt: minutesAgo(45),
      items: [
        {
          id: 'item-002-a',
          productId: 'prod-06',
          productName: 'Ciprofloxacina 500mg Farma',
          dosage: '500 mg',
          presentation: '10 Comprimidos revestidos',
          unitPrice: 3200.0,
          quantity: 2,
          requiresPrescription: true,
          subtotal: 6400.0,
        },
      ],
    },
    {
      id: 'ord-003',
      orderNumber: 'CF-AO-2026-00388',
      customerId: 'cust-03',
      customerName: 'João Baptista Kiala',
      customerPhone: '+244912777888',
      pharmacyId: APPROVED_PHARM_ID,
      status: 'READY_FOR_DELIVERY',
      requiresPrescription: false,
      subtotal: 8200.0,
      deliveryFee: 0.0,
      totalAmount: 8200.0,
      deliveryType: 'STORE_PICKUP',
      shippingProvince: 'Luanda',
      shippingMunicipality: 'Luanda',
      shippingDistrict: 'Alvalade',
      shippingStreet: 'Levantamento no Balcão da Farmácia Central',
      shippingReferencePoint: 'Apresentar documento de identificação (BI)',
      paymentMethod: 'MULTICAIXA_EXPRESS',
      createdAt: hoursAgo(8),
      updatedAt: hoursAgo(2),
      items: [
        {
          id: 'item-003-a',
          productId: 'prod-02',
          productName: 'Paracetamol 500mg Farma',
          dosage: '500 mg',
          presentation: '20 Comprimidos efervescentes',
          unitPrice: 1200.0,
          quantity: 1,
          requiresPrescription: false,
          subtotal: 1200.0,
        },
        {
          id: 'item-003-b',
          productId: 'prod-07',
          productName: 'Vitamina C 1000mg + Zinco',
          dosage: '1000 mg / 10 mg',
          presentation: '20 Comprimidos efervescentes',
          unitPrice: 3500.0,
          quantity: 2,
          requiresPrescription: false,
          subtotal: 7000.0,
        },
      ],
    },
    {
      id: 'ord-004',
      orderNumber: 'CF-AO-2026-00210',
      customerId: 'cust-04',
      customerName: 'Teresa de Jesus Silva',
      customerPhone: '+244944888999',
      pharmacyId: APPROVED_PHARM_ID,
      status: 'COMPLETED',
      requiresPrescription: false,
      subtotal: 1800.0,
      deliveryFee: 1200.0,
      totalAmount: 3000.0,
      deliveryType: 'HOME_DELIVERY',
      shippingProvince: 'Luanda',
      shippingMunicipality: 'Talatona',
      shippingDistrict: 'Benfica',
      shippingStreet: 'Condomínio Bem Estar, Vivenda 18',
      shippingReferencePoint: 'Entrada B do condomínio',
      paymentMethod: 'CASH_ON_DELIVERY',
      createdAt: daysAgo(1),
      updatedAt: hoursAgo(22),
      items: [
        {
          id: 'item-004-a',
          productId: 'prod-04',
          productName: 'Ibuprofeno 400mg Farma',
          dosage: '400 mg',
          presentation: '30 Comprimidos',
          unitPrice: 1800.0,
          quantity: 1,
          requiresPrescription: false,
          subtotal: 1800.0,
        },
      ],
    },
  ];

  for (const order of orders) {
    const { items, ...data } = order;
    const { id, ...scalars } = data;
    const payment = order.paymentDetails;

    const shared: Prisma.OrderUncheckedCreateInput = {
      ...data,
      paymentDetails: payment ? toSeedJson(payment) : undefined,
      trackingHistory: order.trackingHistory ? toSeedJson(order.trackingHistory) : undefined,
      isPaid: payment?.isPaid ?? false,
      paidAt: payment?.paidAt ?? null,
      refundedAt: payment?.refundedAt ?? null,
      refundNote: payment?.refundNote ?? null,
      items: {
        create: items.map((item) => ({ ...item })),
      },
    };

    await prisma.order.upsert({
      where: { id },
      update: {
        ...scalars,
        paymentDetails: payment ? toSeedJson(payment) : undefined,
        trackingHistory: order.trackingHistory ? toSeedJson(order.trackingHistory) : undefined,
        isPaid: payment?.isPaid ?? false,
        paidAt: payment?.paidAt ?? null,
        refundedAt: payment?.refundedAt ?? null,
        refundNote: payment?.refundNote ?? null,
        items: {
          deleteMany: {},
          create: items.map((item) => ({ ...item })),
        },
      },
      create: shared,
    });
  }
}

/** Remove todos os dados e volta a semear o estado de demonstração. */
export async function resetSeedDatabase(): Promise<void> {
  await prisma.$transaction([
    prisma.orderItem.deleteMany(),
    prisma.order.deleteMany(),
    prisma.product.deleteMany(),
    prisma.pharmacyProfile.deleteMany(),
    prisma.auditLog.deleteMany(),
    prisma.address.deleteMany(),
    prisma.deliveryZone.deleteMany(),
    prisma.user.deleteMany(),
  ]);
  await seedDatabase();
}

interface SeedOrderItem {
  id: string;
  productId: string;
  productName: string;
  dosage: string;
  presentation: string;
  unitPrice: number;
  quantity: number;
  requiresPrescription: boolean;
  subtotal: number;
}

interface SeedOrder {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  pharmacyId: string;
  status: 'PENDING' | 'PREPARING' | 'READY_FOR_DELIVERY' | 'COMPLETED' | 'CANCELLED';
  requiresPrescription: boolean;
  prescriptionUrl?: string;
  prescriptionStatus?: 'PENDING_VALIDATION' | 'APPROVED' | 'REJECTED';
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  deliveryType: 'HOME_DELIVERY' | 'STORE_PICKUP';
  shippingProvince: string;
  shippingMunicipality: string;
  shippingDistrict: string;
  shippingStreet: string;
  shippingReferencePoint: string;
  paymentMethod: 'MULTICAIXA_EXPRESS' | 'MULTICAIXA_REFERENCE' | 'CASH_ON_DELIVERY' | 'POS_ON_DELIVERY' | 'BANK_TRANSFER';
  paymentDetails?: {
    method: 'MULTICAIXA_EXPRESS';
    methodLabel: string;
    amount: number;
    currency: 'AOA';
    isPaid: boolean;
    paidAt?: Date;
    refundedAt?: Date;
    refundNote?: string;
    mcxPhone?: string;
    mcxPushStatus?: 'PENDING_USER_CONFIRMATION' | 'APPROVED' | 'EXPIRED' | 'REJECTED';
    entity?: string;
    reference?: string;
  };
  trackingHistory?: OrderTrackingStep[];
  createdAt: Date;
  updatedAt: Date;
  items: SeedOrderItem[];
}

function toSeedJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}
