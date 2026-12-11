// ==============================================================================
// CasaFarma — PostgreSQL local de desenvolvimento (embedded-postgres)
// ==============================================================================
// Sobe uma instância PostgreSQL real em localhost:5433 com os dados em `.pgdata`.
// Usar apenas em desenvolvimento/CI. Em produção usar um serviço gerido
// (Neon, Supabase, RDS) e definir DATABASE_URL no ambiente.
// ==============================================================================

import fs from 'node:fs';
import path from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';

const port = Number(process.env.PGPORT ?? 5433);
const databaseDir = path.join(process.cwd(), '.pgdata');
const database = process.env.PGDATABASE ?? 'casafarma';
const user = process.env.PGUSER ?? 'casafarma';
const password = process.env.PGPASSWORD ?? 'casafarma';

async function main() {
  const pg = new EmbeddedPostgres({
    databaseDir,
    port,
    user,
    password,
    persistent: true,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    onLog: (message) => process.stdout.write(`[postgres] ${message}\n`),
    onError: (error) => process.stderr.write(`[postgres:error] ${String(error)}\n`),
  });

  const initialised = fs.existsSync(path.join(databaseDir, 'PG_VERSION'));
  if (!initialised) {
    console.log(`A inicializar cluster PostgreSQL em ${databaseDir}...`);
    await pg.initialise();
  }

  await pg.start();
  console.log(`PostgreSQL disponível em postgresql://${user}:***@localhost:${port}/${database}`);

  try {
    await pg.createDatabase(database);
    console.log(`Base de dados "${database}" criada.`);
  } catch {
    console.log(`Base de dados "${database}" já existe.`);
  }

  // Mantém o processo vivo enquanto o utilizador não interromper (Ctrl+C).
  await new Promise<void>((resolve) => {
    const shutdown = async () => {
      console.log('\nA parar PostgreSQL...');
      await pg.stop().catch(() => undefined);
      resolve();
    };
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
