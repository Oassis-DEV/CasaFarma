// ==============================================================================
// CasaFarma — backup lógico da base de dados
// ==============================================================================
// Requer as ferramentas de cliente PostgreSQL (`pg_dump`) no PATH ou em PG_DUMP.
//   bun run db:backup
// Produz um ficheiro custom-format em `.backups/`, restaurável com `db:restore`.
// ==============================================================================

import { mkdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

function connectionFromEnv() {
  const raw = process.env.DATABASE_URL;
  if (!raw) {
    throw new Error('DATABASE_URL não está definido.');
  }

  const url = new URL(raw);
  const database = decodeURIComponent(url.pathname.replace(/^\//, ''));
  if (!database) {
    throw new Error('DATABASE_URL não contém o nome da base de dados.');
  }

  return {
    host: url.hostname,
    port: url.port || '5432',
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database,
  };
}

function main() {
  const connection = connectionFromEnv();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const directory = resolve(process.cwd(), '.backups');
  const file = resolve(directory, `casafarma-${stamp}.dump`);

  mkdirSync(directory, { recursive: true });

  const result = spawnSync(
    process.env.PG_DUMP || 'pg_dump',
    [
      '--format=custom',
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
      '--file',
      file,
    ],
    {
      env: { ...process.env, PGPASSWORD: connection.password },
      encoding: 'utf8',
    }
  );

  if (result.error) {
    console.error(
      'Não foi possível executar pg_dump. Instale as ferramentas de cliente PostgreSQL ou defina PG_DUMP.'
    );
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error(result.stderr || 'pg_dump falhou.');
    process.exit(result.status ?? 1);
  }

  const size = statSync(file).size;
  console.log(`Backup criado: ${file} (${(size / 1024 / 1024).toFixed(2)} MiB)`);
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
