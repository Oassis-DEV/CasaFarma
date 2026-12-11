// ==============================================================================
// CasaFarma — restauro de backup lógico
// ==============================================================================
// Requer `pg_restore` no PATH ou em PG_RESTORE.
//   bun run db:restore -- .backups/casafarma-....dump --yes
// ATENÇÃO: substitui os dados atuais da base de dados alvo.
// ==============================================================================

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

function connectionFromEnv() {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error('DATABASE_URL não está definido.');

  const url = new URL(raw);
  const database = decodeURIComponent(url.pathname.replace(/^\//, ''));
  if (!database) throw new Error('DATABASE_URL não contém o nome da base de dados.');

  return {
    host: url.hostname,
    port: url.port || '5432',
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database,
  };
}

function main() {
  const args = process.argv.slice(2);
  const fileArg = args.find((arg) => !arg.startsWith('--'));
  const confirmed = args.includes('--yes');

  if (!fileArg) {
    console.error('Uso: bun run db:restore -- <ficheiro.dump> --yes');
    process.exit(1);
  }
  if (!confirmed) {
    console.error('Restauro destrutivo. Repita com --yes para confirmar.');
    process.exit(1);
  }

  const file = resolve(process.cwd(), fileArg);
  if (!existsSync(file)) {
    console.error(`Ficheiro não encontrado: ${file}`);
    process.exit(1);
  }

  const connection = connectionFromEnv();
  const result = spawnSync(
    process.env.PG_RESTORE || 'pg_restore',
    [
      '--clean',
      '--if-exists',
      '--no-owner',
      '--no-privileges',
      '--host',
      connection.host,
      '--port',
      connection.port,
      '--username',
      connection.user,
      '--dbname',
      connection.database,
      file,
    ],
    {
      env: { ...process.env, PGPASSWORD: connection.password },
      encoding: 'utf8',
    }
  );

  if (result.error) {
    console.error(
      'Não foi possível executar pg_restore. Instale as ferramentas de cliente PostgreSQL ou defina PG_RESTORE.'
    );
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error(result.stderr || 'pg_restore falhou.');
    process.exit(result.status ?? 1);
  }

  console.log(`Restauro concluído a partir de ${file}`);
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
