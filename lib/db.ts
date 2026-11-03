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

// In-Memory Global Store singleton (mantido durante o runtime da aplicação)
declare global {
  var __casafarma_users: Map<string, DbUser> | undefined;
  var __casafarma_pharmacies: Map<string, DbPharmacyProfile> | undefined;
  var __casafarma_products: Map<string, DbProduct> | undefined;
  var __casafarma_initialized: boolean | undefined;
}

const usersMap = global.__casafarma_users ?? new Map<string, DbUser>();
const pharmaciesMap = global.__casafarma_pharmacies ?? new Map<string, DbPharmacyProfile>();
const productsMap = global.__casafarma_products ?? new Map<string, DbProduct>();

if (process.env.NODE_ENV !== 'production') {
  global.__casafarma_users = usersMap;
  global.__casafarma_pharmacies = pharmaciesMap;
  global.__casafarma_products = productsMap;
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

  // 4. Utente Comum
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
    async listByPharmacy(pharmacyId: string): Promise<DbProduct[]> {
      await ensureSeedData();
      return Array.from(productsMap.values()).filter((p) => p.pharmacyId === pharmacyId);
    },

    async countByPharmacy(pharmacyId: string): Promise<number> {
      await ensureSeedData();
      return Array.from(productsMap.values()).filter((p) => p.pharmacyId === pharmacyId).length;
    },
  },
};
