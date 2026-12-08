// ==============================================================================
// CasaFarma - Portal inicial de cada perfil autenticado
// ==============================================================================

import type { UserRole } from './constants';

/**
 * Devolve a página principal do perfil. É usada pelo logotipo e pela ligação
 * "Perfil" da navbar para que cada utilizador regresse ao seu próprio portal,
 * em vez de ser sempre enviado para o catálogo público.
 */
export function getPortalPath(role: UserRole): string {
  switch (role) {
    case 'ADMIN':
      return '/dashboard/admin';
    case 'PHARMACY_OWNER':
      return '/dashboard/pharmacy';
    default:
      return '/dashboard/customer';
  }
}
