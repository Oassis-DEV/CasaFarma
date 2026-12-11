# `prisma/` — modelo de dados PostgreSQL

A aplicação usa **Prisma + PostgreSQL** em runtime. O schema é a fonte de
verdade do modelo de domínio e as migrações são versionadas neste diretório.

## Ficheiros

- `schema.prisma` — modelos, enums, índices e relações.
- `migrations/` — migrações SQL versionadas (`prisma migrate`).
- `seed.ts` — entrada do seed (`bun run db:seed`).

## Comandos

```bash
bun run db:dev         # PostgreSQL local (embedded, porta 5433)
bun run db:migrate     # criar/aplicar migração em desenvolvimento
bun run db:deploy      # aplicar migrações em produção
bun run db:seed        # semear dados de demonstração (nunca em produção)
bun run db:create-admin # criar/atualizar o admin inicial em produção
bun run db:reset       # limpar e voltar a semear
bun run db:studio      # explorar dados
```

## Convenções

- Dinheiro em Kwanzas usa `Decimal(12, 2)`; nunca `Float`.
- Enums da BD espelham os tipos de `lib/db/types.ts`.
- `OrderItem` guarda um snapshot do produto; não tem FK para `Product` para
  preservar o histórico mesmo quando o produto é desativado.
- `trackingHistory`, `notificationsLog` e `paymentDetails` são JSONB porque são
  snapshots históricos lidos sempre com a encomenda.
- `users.phone` e `users.nif` são únicos (o login por telefone não pode ser
  ambíguo).
- `audit_logs` é append-only por convenção.
- `rate_limit_buckets` guarda contadores de janela fixa; as chaves são hashes de
  IP/identificador, nunca os valores em claro.

## Seed

O seed é idempotente e cria contas de demonstração, farmácias, produtos e
encomendas. **Não** corre automaticamente: usa `bun run db:seed` e, em
produção, o script recusa correr salvo `ALLOW_DEMO_SEED=true`.

Em produção usa `bun run db:create-admin` (com `ADMIN_EMAIL`, `ADMIN_PASSWORD`,
`ADMIN_PHONE` e, opcionalmente, `ADMIN_NAME`/`ADMIN_NIF`). Este script cria
apenas a conta ADMIN e recusa transformar uma conta existente de outro papel.
