# `prisma/schema.prisma` — schema de referência (não ativo)

Este diretório contém apenas um **schema de referência** para uma futura
migração para PostgreSQL. A aplicação em execução **não usa Prisma**:

- O runtime lê e escreve numa base de dados em memória (`lib/db.ts`).
- `prisma` e `@prisma/client` não constam no `package.json`.
- Não existem migrações nem ligação a `DATABASE_URL`.

## Porque está aqui?

Serve como documentação do modelo de domínio (utilizadores, farmácias,
produtos, encomendas e itens) e como ponto de partida para a migração.

## Antes de ativar

1. Instalar `prisma` (dev) e `@prisma/client` (runtime).
2. Configurar `DATABASE_URL` no ambiente.
3. Alinhar os enums do schema com os tipos de `lib/db.ts` — atualmente usam
   nomenclaturas diferentes (ex.: `PENDING_PAYMENT`/`PROCESSING` no schema vs
   `PENDING`/`PREPARING`/`READY_FOR_DELIVERY` no runtime).
4. Criar a migração inicial: `npx prisma migrate dev --name init`.
5. Substituir gradualmente as chamadas a `db.*` pela camada Prisma.
