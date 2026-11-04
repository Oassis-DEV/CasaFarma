// ==============================================================================
// CasaFarma - Camada de Dados e Persistência Híbrida (Prisma + Fallback Seguro)
// Permite desenvolvimento e execução imediata mesmo antes do `prisma migrate`
// ==============================================================================

import { hashPassword } from './auth/crypto';
import { UserRole, VerificationStatus } from './auth/constants';

export interface DbUser {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  phone: string;
  nif?: string;
  role: UserRole;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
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

export type PharmacyOrderStatus = 'PENDING' | 'PREPARING' | 'READY_FOR_DELIVERY' | 'COMPLETED' | 'CANCELLED';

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
  paymentMethod: string;
  createdAt: Date;
  updatedAt: Date;
  items: DbOrderItem[];
}

// In-Memory Global Store singleton (mantido durante o runtime da aplicação)
declare global {
  var __casafarma_users: Map<string, DbUser> | undefined;
  var __casafarma_pharmacies: Map<string, DbPharmacyProfile> | undefined;
  var __casafarma_products: Map<string, DbProduct> | undefined;
  var __casafarma_orders: Map<string, DbOrder> | undefined;
  var __casafarma_initialized: boolean | undefined;
}

const usersMap = global.__casafarma_users ?? new Map<string, DbUser>();
const pharmaciesMap = global.__casafarma_pharmacies ?? new Map<string, DbPharmacyProfile>();
const productsMap = global.__casafarma_products ?? new Map<string, DbProduct>();
const ordersMap = global.__casafarma_orders ?? new Map<string, DbOrder>();

if (process.env.NODE_ENV !== 'production') {
  global.__casafarma_users = usersMap;
  global.__casafarma_pharmacies = pharmaciesMap;
  global.__casafarma_products = productsMap;
  global.__casafarma_orders = ordersMap;
}

/**
 * Inicializa a base de dados com contas semente (Admin, Farmácia Aprovada, Farmácia Pendente, Utente)
 */
export async function ensureSeedData() {
  if (global.__casafarma_initialized) return;

  // 1. Admin do MINSA / CasaFarma
  const adminId = 'admin-user-01';
  const adminPassHash = await hashPassword('AdminCasaFarma2026!');
  usersMap.set(adminId, {
    id: adminId,
    email: 'admin@casafarma.ao',
    passwordHash: adminPassHash,
    fullName: 'Dr. Auditor MINSA / Admin CasaFarma',
    phone: '+244923000001',
    nif: '0054321980',
    role: 'ADMIN',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  // 2. Farmácia Aprovada (Farmácia Central de Luanda)
  const approvedOwnerId = 'pharm-owner-approved-01';
  const approvedPharmId = 'pharm-profile-approved-01';
  const pharmPassHash = await hashPassword('Farmacia2026!');
  
  usersMap.set(approvedOwnerId, {
    id: approvedOwnerId,
    email: 'central.luanda@casafarma.ao',
    passwordHash: pharmPassHash,
    fullName: 'Dra. Esperança Manuel (RT)',
    phone: '+244923111222',
    nif: '5412345678',
    role: 'PHARMACY_OWNER',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  pharmaciesMap.set(approvedPharmId, {
    id: approvedPharmId,
    userId: approvedOwnerId,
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
    verifiedById: adminId,
    province: 'Luanda',
    municipality: 'Luanda',
    districtOrBairro: 'Maianga',
    street: 'Avenida 4 de Fevereiro, Marginal',
    referencePoint: 'Próximo ao Porto de Luanda',
    contactPhone: '+244923111222',
    contactEmail: 'central.luanda@casafarma.ao',
    isOpen: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  // Produtos iniciais para a farmácia aprovada
  productsMap.set('prod-01', {
    id: 'prod-01',
    pharmacyId: approvedPharmId,
    name: 'Coartem 20/120mg',
    activeIngredient: 'Arteméter + Lumefantrina',
    dosage: '20 mg / 120 mg',
    presentation: '24 Comprimidos',
    description: 'Tratamento de primeira linha para malária não complicada por P. falciparum.',
    category: 'Antimaláricos',
    price: 4500.00,
    stock: 80,
    requiresPrescription: true,
    imageUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600',
    isActive: true,
  });

  productsMap.set('prod-02', {
    id: 'prod-02',
    pharmacyId: approvedPharmId,
    name: 'Paracetamol 500mg Farma',
    activeIngredient: 'Paracetamol',
    dosage: '500 mg',
    presentation: '20 Comprimidos efervescentes',
    description: 'Analgésico e antipirético indicado para dores e febre.',
    category: 'Analgésicos e Antipiréticos',
    price: 1200.00,
    stock: 250,
    requiresPrescription: false,
    imageUrl: 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=600',
    isActive: true,
  });

  productsMap.set('prod-03', {
    id: 'prod-03',
    pharmacyId: approvedPharmId,
    name: 'Amoxicilina + Ácido Clavulânico 875/125mg',
    activeIngredient: 'Amoxicilina + Clavulanato de Potássio',
    dosage: '875 mg / 125 mg',
    presentation: '12 Comprimidos revestidos',
    description: 'Antibiótico de largo espectro para infeções bacterianas respiratórias e urinárias.',
    category: 'Antibióticos',
    price: 6800.00,
    stock: 8, // Estoque Baixo (< 15)
    requiresPrescription: true,
    imageUrl: 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=600',
    isActive: true,
  });

  productsMap.set('prod-04', {
    id: 'prod-04',
    pharmacyId: approvedPharmId,
    name: 'Ibuprofeno 400mg Farma',
    activeIngredient: 'Ibuprofeno',
    dosage: '400 mg',
    presentation: '30 Comprimidos',
    description: 'Anti-inflamatório não esteroide (AINE) para alívio de dor, inflamação e febre.',
    category: 'Analgésicos e Anti-inflamatórios',
    price: 1800.00,
    stock: 95,
    requiresPrescription: false,
    imageUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600',
    isActive: true,
  });

  productsMap.set('prod-05', {
    id: 'prod-05',
    pharmacyId: approvedPharmId,
    name: 'Omeprazol 20mg Farma',
    activeIngredient: 'Omeprazol',
    dosage: '20 mg',
    presentation: '28 Cápsulas gastro-resistentes',
    description: 'Inibidor da bomba de protões para refluxo gastroesofágico e úlceras.',
    category: 'Aparelho Digestivo',
    price: 2400.00,
    stock: 12, // Estoque Baixo (< 15)
    requiresPrescription: false,
    imageUrl: 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=600',
    isActive: true,
  });

  productsMap.set('prod-06', {
    id: 'prod-06',
    pharmacyId: approvedPharmId,
    name: 'Ciprofloxacina 500mg Farma',
    activeIngredient: 'Cloridrato de Ciprofloxacina',
    dosage: '500 mg',
    presentation: '10 Comprimidos revestidos',
    description: 'Quinolona antibacteriana indicada para infeções severas.',
    category: 'Antibióticos',
    price: 3200.00,
    stock: 4, // Estoque Baixo Crítico (< 15)
    requiresPrescription: true,
    imageUrl: 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=600',
    isActive: true,
  });

  productsMap.set('prod-07', {
    id: 'prod-07',
    pharmacyId: approvedPharmId,
    name: 'Vitamina C 1000mg + Zinco',
    activeIngredient: 'Ácido Ascórbico + Zinco',
    dosage: '1000 mg / 10 mg',
    presentation: '20 Comprimidos efervescentes',
    description: 'Reforço do sistema imunitário e ação antioxidante.',
    category: 'Suplementos e Vitaminas',
    price: 3500.00,
    stock: 110,
    requiresPrescription: false,
    imageUrl: 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=600',
    isActive: true,
  });

  // 3. Farmácia Pendente de Verificação (Farmácia Viana Vida)
  const pendingOwnerId = 'pharm-owner-pending-02';
  const pendingPharmId = 'pharm-profile-pending-02';
  usersMap.set(pendingOwnerId, {
    id: pendingOwnerId,
    email: 'viana.vida@casafarma.ao',
    passwordHash: pharmPassHash,
    fullName: 'Dr. António Bento',
    phone: '+244944333444',
    nif: '5499887766',
    role: 'PHARMACY_OWNER',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  pharmaciesMap.set(pendingPharmId, {
    id: pendingPharmId,
    userId: pendingOwnerId,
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
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  // 4. Farmácia Pendente 2 (Farmácia Benguela Central)
  const pendingBenguelaOwnerId = 'pharm-owner-pending-03';
  const pendingBenguelaPharmId = 'pharm-profile-pending-03';
  usersMap.set(pendingBenguelaOwnerId, {
    id: pendingBenguelaOwnerId,
    email: 'benguela.central@casafarma.ao',
    passwordHash: pharmPassHash,
    fullName: 'Dra. Catarina Kalufe',
    phone: '+244922119988',
    nif: '5477665544',
    role: 'PHARMACY_OWNER',
    isActive: true,
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    updatedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
  });

  pharmaciesMap.set(pendingBenguelaPharmId, {
    id: pendingBenguelaPharmId,
    userId: pendingBenguelaOwnerId,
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
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    updatedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
  });

  // 5. Farmácia Rejeitada (Farmácia Huambo Bem-Estar)
  const rejectedHuamboOwnerId = 'pharm-owner-rejected-04';
  const rejectedHuamboPharmId = 'pharm-profile-rejected-04';
  usersMap.set(rejectedHuamboOwnerId, {
    id: rejectedHuamboOwnerId,
    email: 'huambo.bemestar@casafarma.ao',
    passwordHash: pharmPassHash,
    fullName: 'Dr. Tomás Chipenda',
    phone: '+244911447700',
    nif: '5433221100',
    role: 'PHARMACY_OWNER',
    isActive: true,
    createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
    updatedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
  });

  pharmaciesMap.set(rejectedHuamboPharmId, {
    id: rejectedHuamboPharmId,
    userId: rejectedHuamboOwnerId,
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
    rejectionReason: 'Cópia da Licença do MINSA com prazo de validade expirado e sem comprovativo de renovação sanitária da ARMED.',
    verifiedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
    verifiedById: adminId,
    province: 'Huambo',
    municipality: 'Huambo',
    districtOrBairro: 'Cidade Alta',
    street: 'Avenida Norton de Matos',
    referencePoint: 'Próximo ao Hospital Geral do Huambo',
    contactPhone: '+244911447700',
    contactEmail: 'huambo.bemestar@casafarma.ao',
    isOpen: false,
    createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
    updatedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
  });

  // 6. Utente Comum
  const customerId = 'customer-user-01';
  const customerPassHash = await hashPassword('Utente2026!');
  usersMap.set(customerId, {
    id: customerId,
    email: 'utente@casafarma.ao',
    passwordHash: customerPassHash,
    fullName: 'Manuel Domingos de Sousa',
    phone: '+244933555666',
    nif: '0087654321',
    role: 'CUSTOMER',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  // 7. Encomendas Iniciais para a Farmácia Aprovada (Farmácia Central de Luanda)
  ordersMap.set('ord-001', {
    id: 'ord-001',
    orderNumber: 'CF-AO-2026-00492',
    customerId: customerId,
    customerName: 'Manuel Domingos de Sousa',
    customerPhone: '+244933555666',
    pharmacyId: approvedPharmId,
    status: 'PREPARING',
    requiresPrescription: true,
    prescriptionUrl: 'https://docs.casafarma.ao/receitas/receita_manuel_sousa_coartem.pdf',
    prescriptionStatus: 'APPROVED',
    subtotal: 5700.00,
    deliveryFee: 1500.00,
    totalAmount: 7200.00,
    deliveryType: 'HOME_DELIVERY',
    shippingProvince: 'Luanda',
    shippingMunicipality: 'Luanda',
    shippingDistrict: 'Maianga',
    shippingStreet: 'Rua 4 de Fevereiro, Edifício Marginal nº 14',
    shippingReferencePoint: 'Próximo ao Porto de Luanda',
    paymentMethod: 'MULTICAIXA_EXPRESS',
    createdAt: new Date(Date.now() - 3 * 3600 * 1000), // 3 horas atrás
    updatedAt: new Date(Date.now() - 1 * 3600 * 1000),
    items: [
      {
        id: 'item-001-a',
        orderId: 'ord-001',
        productId: 'prod-01',
        productName: 'Coartem 20/120mg',
        dosage: '20 mg / 120 mg',
        presentation: '24 Comprimidos',
        unitPrice: 4500.00,
        quantity: 1,
        requiresPrescription: true,
        subtotal: 4500.00,
      },
      {
        id: 'item-001-b',
        orderId: 'ord-001',
        productId: 'prod-02',
        productName: 'Paracetamol 500mg Farma',
        dosage: '500 mg',
        presentation: '20 Comprimidos efervescentes',
        unitPrice: 1200.00,
        quantity: 1,
        requiresPrescription: false,
        subtotal: 1200.00,
      },
    ],
  });

  ordersMap.set('ord-002', {
    id: 'ord-002',
    orderNumber: 'CF-AO-2026-00518',
    customerId: 'cust-02',
    customerName: 'Dra. Ana Paula dos Santos',
    customerPhone: '+244923444555',
    pharmacyId: approvedPharmId,
    status: 'PENDING',
    requiresPrescription: true,
    prescriptionUrl: 'https://docs.casafarma.ao/receitas/receita_ana_ciprofloxacina.pdf',
    prescriptionStatus: 'PENDING_VALIDATION',
    subtotal: 6400.00,
    deliveryFee: 1500.00,
    totalAmount: 7900.00,
    deliveryType: 'HOME_DELIVERY',
    shippingProvince: 'Luanda',
    shippingMunicipality: 'Kilamba Kiaxi',
    shippingDistrict: 'Nova Vida',
    shippingStreet: 'Rua 28, Casa 124',
    shippingReferencePoint: 'Junto à Farmácia Popular',
    paymentMethod: 'MULTICAIXA_EXPRESS',
    createdAt: new Date(Date.now() - 45 * 60 * 1000), // 45 minutos atrás
    updatedAt: new Date(Date.now() - 45 * 60 * 1000),
    items: [
      {
        id: 'item-002-a',
        orderId: 'ord-002',
        productId: 'prod-06',
        productName: 'Ciprofloxacina 500mg Farma',
        dosage: '500 mg',
        presentation: '10 Comprimidos revestidos',
        unitPrice: 3200.00,
        quantity: 2,
        requiresPrescription: true,
        subtotal: 6400.00,
      },
    ],
  });

  ordersMap.set('ord-003', {
    id: 'ord-003',
    orderNumber: 'CF-AO-2026-00388',
    customerId: 'cust-03',
    customerName: 'João Baptista Kiala',
    customerPhone: '+244912777888',
    pharmacyId: approvedPharmId,
    status: 'READY_FOR_DELIVERY',
    requiresPrescription: false,
    subtotal: 8200.00,
    deliveryFee: 0.00,
    totalAmount: 8200.00,
    deliveryType: 'STORE_PICKUP',
    shippingProvince: 'Luanda',
    shippingMunicipality: 'Luanda',
    shippingDistrict: 'Alvalade',
    shippingStreet: 'Levantamento no Balcão da Farmácia Central',
    shippingReferencePoint: 'Apresentar documento de identificação (BI)',
    paymentMethod: 'MULTICAIXA_EXPRESS',
    createdAt: new Date(Date.now() - 8 * 3600 * 1000), // 8 horas atrás
    updatedAt: new Date(Date.now() - 2 * 3600 * 1000),
    items: [
      {
        id: 'item-003-a',
        orderId: 'ord-003',
        productId: 'prod-02',
        productName: 'Paracetamol 500mg Farma',
        dosage: '500 mg',
        presentation: '20 Comprimidos efervescentes',
        unitPrice: 1200.00,
        quantity: 1,
        requiresPrescription: false,
        subtotal: 1200.00,
      },
      {
        id: 'item-003-b',
        orderId: 'ord-003',
        productId: 'prod-07',
        productName: 'Vitamina C 1000mg + Zinco',
        dosage: '1000 mg / 10 mg',
        presentation: '20 Comprimidos efervescentes',
        unitPrice: 3500.00,
        quantity: 2,
        requiresPrescription: false,
        subtotal: 7000.00,
      },
    ],
  });

  ordersMap.set('ord-004', {
    id: 'ord-004',
    orderNumber: 'CF-AO-2026-00210',
    customerId: 'cust-04',
    customerName: 'Teresa de Jesus Silva',
    customerPhone: '+244944888999',
    pharmacyId: approvedPharmId,
    status: 'COMPLETED',
    requiresPrescription: false,
    subtotal: 1800.00,
    deliveryFee: 1200.00,
    totalAmount: 3000.00,
    deliveryType: 'HOME_DELIVERY',
    shippingProvince: 'Luanda',
    shippingMunicipality: 'Talatona',
    shippingDistrict: 'Benfica',
    shippingStreet: 'Condomínio Bem Estar, Vivenda 18',
    shippingReferencePoint: 'Entrada B do condomínio',
    paymentMethod: 'CASH_ON_DELIVERY',
    createdAt: new Date(Date.now() - 24 * 3600 * 1000), // 1 dia atrás
    updatedAt: new Date(Date.now() - 22 * 3600 * 1000),
    items: [
      {
        id: 'item-004-a',
        orderId: 'ord-004',
        productId: 'prod-04',
        productName: 'Ibuprofeno 400mg Farma',
        dosage: '400 mg',
        presentation: '30 Comprimidos',
        unitPrice: 1800.00,
        quantity: 1,
        requiresPrescription: false,
        subtotal: 1800.00,
      },
    ],
  });

  global.__casafarma_initialized = true;
}

// ------------------------------------------------------------------------------
// Métodos de Repositório
// ------------------------------------------------------------------------------

export const db = {
  user: {
    async findByEmailOrPhone(identifier: string): Promise<DbUser | null> {
      await ensureSeedData();
      const cleaned = identifier.trim().toLowerCase();
      for (const u of usersMap.values()) {
        if (u.email.toLowerCase() === cleaned || u.phone.replace(/\D/g, '') === cleaned.replace(/\D/g, '')) {
          return u;
        }
      }
      return null;
    },

    async findById(id: string): Promise<DbUser | null> {
      await ensureSeedData();
      return usersMap.get(id) || null;
    },

    async create(user: Omit<DbUser, 'id' | 'createdAt' | 'updatedAt'>): Promise<DbUser> {
      await ensureSeedData();
      const id = `user-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const newUser: DbUser = {
        ...user,
        id,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      usersMap.set(id, newUser);
      return newUser;
    },

    async countAll(): Promise<number> {
      await ensureSeedData();
      return usersMap.size;
    },
  },

  pharmacyProfile: {
    async findByUserId(userId: string): Promise<DbPharmacyProfile | null> {
      await ensureSeedData();
      for (const p of pharmaciesMap.values()) {
        if (p.userId === userId) return p;
      }
      return null;
    },

    async findById(id: string): Promise<DbPharmacyProfile | null> {
      await ensureSeedData();
      return pharmaciesMap.get(id) || null;
    },

    async findByNif(nif: string): Promise<DbPharmacyProfile | null> {
      await ensureSeedData();
      for (const p of pharmaciesMap.values()) {
        if (p.nif === nif) return p;
      }
      return null;
    },

    async create(data: Omit<DbPharmacyProfile, 'id' | 'createdAt' | 'updatedAt'>): Promise<DbPharmacyProfile> {
      await ensureSeedData();
      const id = `pharm-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const newProfile: DbPharmacyProfile = {
        ...data,
        id,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      pharmaciesMap.set(id, newProfile);
      return newProfile;
    },

    async updateStatus(id: string, status: VerificationStatus, verifiedById?: string, rejectionReason?: string): Promise<DbPharmacyProfile | null> {
      await ensureSeedData();
      const profile = pharmaciesMap.get(id);
      if (!profile) return null;

      profile.statusVerificacao = status;
      profile.verifiedAt = new Date();
      if (verifiedById) profile.verifiedById = verifiedById;
      if (rejectionReason) profile.rejectionReason = rejectionReason;
      profile.updatedAt = new Date();

      pharmaciesMap.set(id, profile);
      return profile;
    },

    async listAll(): Promise<DbPharmacyProfile[]> {
      await ensureSeedData();
      return Array.from(pharmaciesMap.values());
    },

    async listPending(): Promise<DbPharmacyProfile[]> {
      await ensureSeedData();
      return Array.from(pharmaciesMap.values()).filter((p) => p.statusVerificacao === 'PENDING');
    },
  },

  product: {
    async findById(id: string): Promise<DbProduct | null> {
      await ensureSeedData();
      return productsMap.get(id) || null;
    },

    async listByPharmacy(pharmacyId: string): Promise<DbProduct[]> {
      await ensureSeedData();
      return Array.from(productsMap.values()).filter((p) => p.pharmacyId === pharmacyId);
    },

    async create(data: Omit<DbProduct, 'id'>): Promise<DbProduct> {
      await ensureSeedData();
      const id = `prod-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      const newProduct: DbProduct = {
        ...data,
        id,
      };
      productsMap.set(id, newProduct);
      return newProduct;
    },

    async update(id: string, data: Partial<DbProduct>): Promise<DbProduct | null> {
      await ensureSeedData();
      const existing = productsMap.get(id);
      if (!existing) return null;

      const updated: DbProduct = {
        ...existing,
        ...data,
      };
      productsMap.set(id, updated);
      return updated;
    },

    async delete(id: string): Promise<boolean> {
      await ensureSeedData();
      return productsMap.delete(id);
    },

    async countByPharmacy(pharmacyId: string): Promise<number> {
      await ensureSeedData();
      return Array.from(productsMap.values()).filter((p) => p.pharmacyId === pharmacyId).length;
    },

    async countAll(): Promise<number> {
      await ensureSeedData();
      return productsMap.size;
    },
  },

  order: {
    async listByPharmacy(pharmacyId: string): Promise<DbOrder[]> {
      await ensureSeedData();
      return Array.from(ordersMap.values())
        .filter((o) => o.pharmacyId === pharmacyId)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    },

    async findById(id: string): Promise<DbOrder | null> {
      await ensureSeedData();
      return ordersMap.get(id) || null;
    },

    async updateStatus(id: string, status: PharmacyOrderStatus): Promise<DbOrder | null> {
      await ensureSeedData();
      const order = ordersMap.get(id);
      if (!order) return null;

      order.status = status;
      order.updatedAt = new Date();
      ordersMap.set(id, order);
      return order;
    },
  },
};
