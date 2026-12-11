// ==============================================================================
// CasaFarma — Script de seed da base de dados
// ==============================================================================
// Uso:
//   bun run db:seed            # semeia (idempotente)
//   bun run db:seed -- --reset # limpa e volta a semear
// ==============================================================================

import { prisma } from '../lib/db/client';
import { seedDatabase, resetSeedDatabase } from '../lib/db/seed';
import { demoModeEnabled } from '../lib/auth/demoCredentials';

async function main() {
  if (!demoModeEnabled()) {
    throw new Error(
      'Seed de demonstração bloqueado. Defina ALLOW_DEMO_SEED=true apenas se souber que está num ambiente controlado.'
    );
  }

  const shouldReset = process.argv.includes('--reset');

  if (shouldReset) {
    console.log('A limpar dados existentes...');
    await resetSeedDatabase();
  } else {
    console.log('A semear dados de demonstração...');
    await seedDatabase();
  }

  const [users, pharmacies, products, orders] = await Promise.all([
    prisma.user.count(),
    prisma.pharmacyProfile.count(),
    prisma.product.count(),
    prisma.order.count(),
  ]);

  console.log(
    `Seed concluído: ${users} utilizadores, ${pharmacies} farmácias, ${products} produtos, ${orders} encomendas.`
  );
}

main()
  .catch((error) => {
    console.error('Falha no seed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
