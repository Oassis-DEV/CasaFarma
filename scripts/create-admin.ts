// ==============================================================================
// CasaFarma — criação do administrador inicial (produção)
// ==============================================================================
// Não é um seed de demonstração: cria apenas uma conta ADMIN a partir de
// variáveis de ambiente, sem farmácias, produtos, utentes ou encomendas.
//
// Uso:
//   ADMIN_EMAIL=admin@dominio.ao \
//   ADMIN_PASSWORD='...' \
//   ADMIN_PHONE='+244923000000' \
//   ADMIN_NAME='Administrador' \
//   bun run db:create-admin
//
// Para atualizar a palavra-passe de um admin existente, repita o comando:
// a versão de sessão é incrementada e as sessões antigas são revogadas.
// ==============================================================================

import { randomUUID } from 'node:crypto';
import { prisma } from '../lib/db/client';
import { hashPassword } from '../lib/auth/crypto';
import {
  normalizeAngolaPhone,
  validateAngolaNIF,
  validatePasswordStrength,
} from '../lib/auth/validators';

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Falta a variável de ambiente ${name}.`);
  }
  return value;
}

async function main() {
  const email = required('ADMIN_EMAIL').toLowerCase();
  const password = required('ADMIN_PASSWORD');
  const phoneInput = required('ADMIN_PHONE');
  const fullName = process.env.ADMIN_NAME?.trim() || 'Administrador CasaFarma';
  const nifInput = process.env.ADMIN_NIF?.trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('ADMIN_EMAIL não é um e-mail válido.');
  }

  const passwordCheck = validatePasswordStrength(password);
  if (!passwordCheck.isValid) {
    throw new Error(`ADMIN_PASSWORD inválida: ${passwordCheck.error}`);
  }

  const phoneCheck = normalizeAngolaPhone(phoneInput);
  if (!phoneCheck.isValid) {
    throw new Error(`ADMIN_PHONE inválido: ${phoneCheck.error || phoneCheck.normalized}`);
  }

  let nif: string | null = null;
  if (nifInput) {
    const nifCheck = validateAngolaNIF(nifInput);
    if (!nifCheck.isValid) {
      throw new Error(`ADMIN_NIF inválido: ${nifCheck.error}`);
    }
    nif = nifInput;
  }

  const existing = await prisma.user.findFirst({
    where: { OR: [{ email }, { phone: phoneCheck.normalized }] },
  });

  if (existing && existing.role !== 'ADMIN') {
    throw new Error(
      `Já existe uma conta com este e-mail/telefone mas com o papel ${existing.role}. Recusado para evitar escalada de privilégios.`
    );
  }

  const passwordHash = await hashPassword(password);

  const admin = existing
    ? await prisma.user.update({
        where: { id: existing.id },
        data: {
          email,
          phone: phoneCheck.normalized,
          fullName,
          nif,
          passwordHash,
          isActive: true,
          sessionVersion: { increment: 1 },
        },
      })
    : await prisma.user.create({
        data: {
          id: randomUUID(),
          email,
          passwordHash,
          fullName,
          phone: phoneCheck.normalized,
          nif,
          role: 'ADMIN',
          isActive: true,
        },
      });

  console.log(
    `Administrador ${existing ? 'atualizado' : 'criado'}: ${admin.email} (${admin.id}).`
  );
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
