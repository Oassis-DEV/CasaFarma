// ==============================================================================
// CasaFarma — credenciais de demonstração (dependentes da BD)
// ==============================================================================
//
// Este módulo só deve ser importado por código de servidor. Em produção
// devolve `null`, pelo que o formulário de login não mostra nem recebe as
// contas de demonstração. Mesmo em desenvolvimento, consulta a base de dados
// para expor apenas contas que existem e estão ativas no PostgreSQL.

import { verifyPassword } from '@/lib/auth/crypto';
import { prisma } from '@/lib/db/client';

export interface DemoCredential {
  identifier: string;
  password: string;
}

export interface DemoCredentials {
  customer?: DemoCredential;
  pharmacyApproved?: DemoCredential;
  pharmacyPending?: DemoCredential;
  admin?: DemoCredential;
}

const DEMO_PASSWORD_BY_ROLE = {
  CUSTOMER: 'Utente2026!',
  PHARMACY_OWNER: 'Farmacia2026!',
  ADMIN: 'AdminCasaFarma2026!',
} as const;

/**
 * O seed de demonstração, o preenchimento rápido do login e o painel de QA
 * partilham a mesma regra: fora de produção estão ativos por omissão; em
 * produção exigem `ALLOW_DEMO_SEED=true` explícito.
 */
export function demoModeEnabled(): boolean {
  if (process.env.ALLOW_DEMO_SEED === 'false') return false;
  if (process.env.NODE_ENV === 'production') {
    return process.env.ALLOW_DEMO_SEED === 'true';
  }
  return true;
}

/**
 * Lê da base de dados os perfis de demonstração ativos e valida que mantêm a
 * palavra-passe de demonstração antes de os disponibilizar no login.
 */
export async function getDemoCredentials(): Promise<DemoCredentials | null> {
  if (!demoModeEnabled()) return null;

  try {
    const users = await prisma.user.findMany({
      where: { isActive: true },
      include: { pharmacyProfile: true },
      orderBy: { createdAt: 'asc' },
    });

    const result: DemoCredentials = {};

    for (const user of users) {
      if (user.role === 'CUSTOMER' && !result.customer) {
        if (await verifyPassword(DEMO_PASSWORD_BY_ROLE.CUSTOMER, user.passwordHash)) {
          result.customer = {
            identifier: user.email,
            password: DEMO_PASSWORD_BY_ROLE.CUSTOMER,
          };
        }
      } else if (user.role === 'PHARMACY_OWNER' && user.pharmacyProfile) {
        const status = user.pharmacyProfile.statusVerificacao;
        if (status === 'APPROVED' && !result.pharmacyApproved) {
          if (await verifyPassword(DEMO_PASSWORD_BY_ROLE.PHARMACY_OWNER, user.passwordHash)) {
            result.pharmacyApproved = {
              identifier: user.email,
              password: DEMO_PASSWORD_BY_ROLE.PHARMACY_OWNER,
            };
          }
        } else if (status === 'PENDING' && !result.pharmacyPending) {
          if (await verifyPassword(DEMO_PASSWORD_BY_ROLE.PHARMACY_OWNER, user.passwordHash)) {
            result.pharmacyPending = {
              identifier: user.email,
              password: DEMO_PASSWORD_BY_ROLE.PHARMACY_OWNER,
            };
          }
        }
      } else if (user.role === 'ADMIN' && !result.admin) {
        if (await verifyPassword(DEMO_PASSWORD_BY_ROLE.ADMIN, user.passwordHash)) {
          result.admin = {
            identifier: user.email,
            password: DEMO_PASSWORD_BY_ROLE.ADMIN,
          };
        }
      }
    }

    if (
      !result.customer &&
      !result.pharmacyApproved &&
      !result.pharmacyPending &&
      !result.admin
    ) {
      return null;
    }

    return result;
  } catch {
    return null;
  }
}
