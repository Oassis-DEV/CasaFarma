// ==============================================================================
// CasaFarma - Testing & QA Control Center (/testing)
// Painel completo para testes manuais multi-role, simulação E2E e suite QA
// ==============================================================================

import { getTestingSnapshotAction } from '@/app/actions/testing';
import { getCurrentSession } from '@/lib/auth/session';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import TestingDashboardClient from './TestingDashboardClient';

export const instant = false;

export const metadata = {
  title: 'Painel de Testes & QA | CasaFarma Angola',
  description: 'Central de testes multi-role, simulador E2E de pedidos, verificação automática e inspetor de dados.',
};

export default async function TestingPage() {
  // `connection()` garante renderização por pedido antes de ler sessão/BD.
  await connection();

  // O Centro de QA expõe impersonação de perfis e reset da base de dados:
  // exige sessão de administrador em qualquer ambiente.
  const session = await getCurrentSession();
  if (!session || session.role !== 'ADMIN') {
    redirect('/auth/login?redirect=/testing');
  }

  const initialSnapshot = await getTestingSnapshotAction();

  return <TestingDashboardClient initialSnapshot={initialSnapshot} />;
}

