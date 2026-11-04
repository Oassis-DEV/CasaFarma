// ==============================================================================
// Redirecionamento canônico para o painel de inventário integrado da farmácia
// ==============================================================================

import { redirect } from 'next/navigation';

export default function PharmacyProductsRedirectPage() {
  redirect('/dashboard/pharmacy');
}
