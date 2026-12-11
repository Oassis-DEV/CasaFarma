// ==============================================================================
// CasaFarma — Cliente Prisma (singleton)
// ==============================================================================
// Em desenvolvimento o HMR recarrega módulos; guardar a instância em globalThis
// evita esgotar o pool de ligações. Em produção cada processo tem a sua.
// ==============================================================================

import { PrismaClient } from '@prisma/client';

declare global {
  var __casafarma_prisma: PrismaClient | undefined;
}

export const prisma =
  global.__casafarma_prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  global.__casafarma_prisma = prisma;
}
