# CasaFarma Angola

Marketplace regulado de medicamentos e farmácias em Angola (MINSA / ARMED / OFA).
Next.js 16 (App Router) + React 19 + TypeScript + Tailwind 4 + PostgreSQL/Prisma.

## Requisitos

- Node.js 20+ ou Bun
- PostgreSQL (local ou gerido)

## Arranque local

```bash
# 1. Instalar dependências
bun install

# 2. Copiar variáveis de ambiente (Prisma e Next leem `.env`)
copy .env.example .env     # Windows
# cp .env.example .env    # macOS/Linux

# 3. Subir PostgreSQL local (porta 5433, dados em .pgdata)
bun run db:dev

# 4. Noutro terminal: aplicar migrações e semear dados de demonstração
bun run db:migrate
bun run db:seed

# 5. Arrancar a aplicação
bun run dev
```

Abrir [http://localhost:3000](http://localhost:3000).

> `bun run db:dev` usa `embedded-postgres` apenas para desenvolvimento. Em
> produção defina `DATABASE_URL` para um PostgreSQL gerido (Neon, Supabase,
> RDS, ...) e corra `bun run db:deploy`.

## Scripts

| Comando | Descrição |
|---|---|
| `bun run dev` | Servidor de desenvolvimento |
| `bun run build` | Build de produção |
| `bun run lint` | ESLint |
| `bun run typecheck` | Verificação de tipos (`tsc --noEmit`) |
| `bun run check` | Tipos + ESLint |
| `bun run db:dev` | PostgreSQL local (embedded) |
| `bun run db:migrate` | Cria/aplica migrações em desenvolvimento |
| `bun run db:deploy` | Aplica migrações em produção |
| `bun run db:seed` | Semeia dados de demonstração (idempotente) |
| `bun run db:setup` | Aplica migrações e semeia dados mock na BD |
| `bun run db:create-admin` | Cria/atualiza o administrador inicial em produção |
| `bun run db:backup` | Backup lógico com `pg_dump` para `.backups/` |
| `bun run db:restore` | Restauro destrutivo com `pg_restore` (exige `--yes`) |
| `bun run db:reset` | Limpa a BD e volta a semear |
| `bun run db:smoke` | Smoke test da camada de dados |
| `bun run db:studio` | Prisma Studio |

## Dados de demonstração e dados operacionais

- **Runtime 100% PostgreSQL.** Páginas, painéis, checkout e QA leem utilizadores,
  farmácias, produtos, encomendas, moradas e zonas de entrega de `db.*`; não há
  arrays de produtos/encomendas/zones importados por componentes.
- Os ficheiros `lib/db/seed.ts` e `lib/db/demoData.ts` são apenas a **semente**
  inicial. Depois de `bun run db:seed`, alterações fazem-se na base de dados
  (Prisma Studio, painel de QA ou SQL) e a aplicação reflete-as sem alterar código.
- As taxas de entrega vivem em `delivery_zones`; `calculateDeliveryFee` exige as
  zonas carregadas da BD e já não usa uma lista estática como fallback.
- `bun run db:seed` é idempotente. `bun run db:reset` limpa e volta a semear.

## Produção

```bash
bun run db:deploy
ADMIN_EMAIL=admin@dominio.ao \
ADMIN_PASSWORD='...' \
ADMIN_PHONE='+244923000000' \
bun run db:create-admin

bun run build
bun run start
```

- **Nunca** correr `db:seed` em produção: o script recusa sem
  `ALLOW_DEMO_SEED=true`, que não deve ser usado.
- `db:create-admin` cria apenas a conta ADMIN, sem dados de demonstração.
- `JWT_SECRET` é obrigatório; a aplicação recusa autenticar sem ele.

## Legal e consentimento

- Documentos publicados em `/legal/terms`, `/legal/privacy` e `/legal/cookies`,
  ligados a partir do site, marketplace e ecrãs de autenticação.
- O registo (utente e farmácia) exige aceitação explícita; o servidor recusa
  sem ela e grava `termsAcceptedAt` + `termsVersion` na conta.
- A versão dos documentos vive em `lib/legal.ts` (`TERMS_VERSION`). Ao alterar
  o texto legal, incremente a versão para que novos registos fiquem associados
  ao documento correto.
- Os textos são um ponto de partida técnico e devem ser revistos por jurista e
  validados com o MINSA antes do lançamento.

## Operação

- **Health check:** `GET /api/health` devolve `200` quando a base de dados e a
  configuração obrigatória estão OK, e `503` caso contrário. Não expõe segredos
  nem detalhes de erros. Use-o no balanceador/orquestrador.
- **CI:** `.github/workflows/ci.yml` corre instalação, migrações, seed de CI,
  verificação de tipos, ESLint, build e smoke test contra PostgreSQL 16.
- **Erros de servidor:** `instrumentation.ts` regista JSON estruturado e redige
  e-mails, telefones, UUIDs e números longos. Defina `ERROR_WEBHOOK_URL` para
  encaminhar para o fornecedor de monitorização (Sentry, Better Stack, ...).
- **Backups:** instale as ferramentas cliente PostgreSQL (`pg_dump`/`pg_restore`)
  e agende:
  ```bash
  bun run db:backup
  # teste de restauro numa base de staging:
  bun run db:restore -- .backups/casafarma-....dump --yes
  ```
  Os ficheiros ficam em `.backups/` (ignorado pelo Git). Defina retenção e
  teste o restauro periodicamente; o backup só é válido depois de restaurado
  com sucesso.
- **Rate limiting:** `RATE_LIMIT_MULTIPLIER` permite aumentar/diminuir os
  limites (por omissão ×5 fora de produção). Os contadores vivem em
  `rate_limit_buckets` e podem ser limpos em manutenção.

## Credenciais de demonstração

Só existem quando `ALLOW_DEMO_SEED` está ativo fora de produção. **Nunca
publicar estas contas em produção.**

| Perfil | E-mail | Palavra-passe |
|---|---|---|
| Utente | `utente@casafarma.ao` | `Utente2026!` |
| Farmácia aprovada | `central.luanda@casafarma.ao` | `Farmacia2026!` |
| Farmácia pendente | `viana.vida@casafarma.ao` | `Farmacia2026!` |
| Admin / MINSA | `admin@casafarma.ao` | `AdminCasaFarma2026!` |

O login de auditor usa uma chave de acesso administrativa adicional, validada
no servidor.

## Estrutura

```
app/                 rotas, layouts e server actions
components/          design system e componentes de domínio
lib/
  db.ts              interface pública da camada de dados
  db/client.ts       cliente Prisma (singleton)
  db/mappers.ts      linhas Prisma → tipos de domínio
  db/seed.ts         dados de demonstração
  db/types.ts        tipos de domínio
  auth/              hashing, sessão, validadores, RBAC
  payments/          simulação EMIS/Multicaxa
  notifications/     templates SMS/WhatsApp
  logistics/         taxas de entrega por província/município
prisma/
  schema.prisma      modelo PostgreSQL
  migrations/        migrações versionadas
  seed.ts            entrada do seed
scripts/             utilitários de desenvolvimento e smoke tests
docs/                requisitos e backlog da v1
```

## Documentação

- [`docs/REQUISITOS.md`](docs/REQUISITOS.md) — requisitos, arquitetura e padrões
- [`docs/V1_GAPS.md`](docs/V1_GAPS.md) — backlog priorizado para a v1
- [`docs/TESTING.md`](docs/TESTING.md) — plano de testes, QA e verificação da BD
- [`docs/OPERATIONS.md`](docs/OPERATIONS.md) — deploy, migrações, backups e incidentes
- [`docs/DEPLOY_FREE.md`](docs/DEPLOY_FREE.md) — demo grátis com GitHub + Vercel + Neon
- [`prisma/README.md`](prisma/README.md) — modelo de dados e migrações

## Estado

Protótipo funcional com persistência PostgreSQL. Pagamentos, notificações e
armazenamento de documentos continuam simulados; ver `docs/V1_GAPS.md` para os
bloqueadores restantes antes de produção.
