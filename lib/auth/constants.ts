// ==============================================================================
// CasaFarma - Constantes e Configurações de Autenticação e RBAC
// ==============================================================================

export const ROLES = {
  CUSTOMER: 'CUSTOMER',
  PHARMACY_OWNER: 'PHARMACY_OWNER',
  ADMIN: 'ADMIN',
} as const;

export type UserRole = (typeof ROLES)[keyof typeof ROLES];

export const VERIFICATION_STATUS = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  SUSPENDED: 'SUSPENDED',
} as const;

export type VerificationStatus = (typeof VERIFICATION_STATUS)[keyof typeof VERIFICATION_STATUS];

export const COOKIE_SESSION_NAME = 'casafarma_session';

// Províncias oficiais da República de Angola
export const ANGOLA_PROVINCES = [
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
  'Luanda',
  'Lunda Norte',
  'Lunda Sul',
  'Malanje',
  'Moxico',
  'Namibe',
  'Uíge',
  'Zaire',
] as const;

// E-mails autorizados para acesso administrativo de emergência/seed
export const DEFAULT_AUTHORIZED_ADMINS = [
  'admin@casafarma.ao',
  'auditoria.minsa@casafarma.ao',
];

