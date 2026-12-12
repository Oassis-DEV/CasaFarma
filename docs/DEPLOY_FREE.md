# Deploy grátis — GitHub + Vercel + Neon

Guia para publicar a CasaFarma numa URL pública sem custo, usando:

```
GitHub (código)  →  Vercel Hobby (Next.js)  →  Neon Free (PostgreSQL)
```

> **Âmbito:** demonstração/apresentação **não comercial**. A Vercel restringe o
> plano Hobby a uso pessoal não comercial; para um produto comercial é
> necessário o plano Pro. Para produção real, ver
> [`docs/OPERATIONS.md`](./OPERATIONS.md).

**O que o GitHub faz e não faz**

| Faz | Não faz |
|---|---|
| Guarda o código e o histórico | Não executa Node.js |
| Dispara o deploy a cada push | Não corre server actions nem `proxy.ts` |
| Fornece CI com GitHub Actions | Não serve API routes nem liga a PostgreSQL |

O GitHub Pages é apenas hospedagem estática e não suporta esta aplicação.

---

## 1. Pré-requisitos

- Conta GitHub com o repositório `Oassis-DEV/CasaFarma`.
- Conta [Vercel](https://vercel.com) (login com GitHub).
- Conta [Neon](https://neon.tech) (login com GitHub).
- O projeto a correr localmente (`bun run db:dev` + `bun run dev`) para validar.

---

## 2. Criar a base de dados no Neon

1. **New Project** → nome `casafarma`, região **AWS eu-central-1 (Frankfurt)**.
2. Abrir **Connection Details** e copiar os dois URLs:

| URL | Uso | Aspeto |
|---|---|---|
| **Pooled** | Runtime da aplicação (Vercel) | host contém `-pooler` |
| **Direct** | Migrações e seed | host sem `-pooler` |

3. Garantir `sslmode=require`. Para Prisma sobre o pooler do Neon, acrescentar
   `&pgbouncer=true` ao URL pooled:

```
postgresql://user:pass@ep-xxx-pooler.eu-central-1.aws.neon.tech/casafarma?sslmode=require&pgbouncer=true
```

> O URL direto **não** deve ser usado em runtime. Guarde-o apenas para migrar.

---

## 3. Migrar e semear a base de dados

A partir da tua máquina, com o URL **direto**:

```bash
bun install

# Aplicar o schema
DATABASE_URL="<DIRECT_URL>" bunx prisma migrate deploy

# Semear dados de demonstração (idempotente)
DATABASE_URL="<DIRECT_URL>" bun run db:seed

# Confirmar
DATABASE_URL="<DIRECT_URL>" bunx prisma migrate status
```

Notas:

- O seed corre fora de produção, por isso não precisa de `ALLOW_DEMO_SEED`.
  Se o comando recusar, execute com `ALLOW_DEMO_SEED=true` na mesma linha.
- Isto cria as 11 contas, 5 farmácias, 12 produtos, 6 encomendas e 5 zonas.
- **Nunca** aponte este passo para uma base com dados reais.

Para confirmar os dados:

```bash
psql "<DIRECT_URL>" -c 'SELECT role, count(*) FROM users GROUP BY role;'
```

---

## 4. Importar na Vercel

1. **Add New → Project → Import Git Repository** → escolher `CasaFarma`.
2. Framework: **Next.js** (detetado automaticamente).
3. Root Directory: `./`.
4. Build Command: o repositório define `vercel-build` (`prisma generate && next build`),
   que a Vercel usa automaticamente. Se preferires configurar na UI, usa
   exatamente `prisma generate && next build`.
5. **Environment Variables** (Production e Preview):

| Variável | Valor | Obrigatória |
|---|---|---|
| `DATABASE_URL` | URL **pooled** do Neon | Sim |
| `JWT_SECRET` | `openssl rand -base64 48` | Sim |
| `NEXT_PUBLIC_SITE_URL` | `https://<projeto>.vercel.app` | Recomendada |
| `ALLOW_DEMO_SEED` | `true` **só para demo pública** | Não |
| `ERROR_WEBHOOK_URL` | endpoint de erros (opcional) | Não |
| `APP_VERSION` | `0.1.0` | Não |

> **Não** defina `ALLOW_DEMO_SEED=true` se a instância tiver dados reais: isso
> reativa os logins demo, o painel `/testing` e o reset de dados de teste.

6. **Deploy**. A região das funções está fixada em `fra1` (Frankfurt) por
   `vercel.json`, próxima do Neon em `eu-central-1`.

---

## 5. Verificação pós-deploy

| # | Verificação | Esperado |
|---|---|---|
| 1 | `https://<projeto>.vercel.app/api/health` | `200` com `checks.database.status = "ok"` |
| 2 | `/marketplace` | 12 produtos de farmácias aprovadas |
| 3 | Login `utente@casafarma.ao` / `Utente2026!` | Entra no painel do utente |
| 4 | Login `central.luanda@casafarma.ao` / `Farmacia2026!` | Painel da farmácia |
| 5 | Login `admin@casafarma.ao` / `AdminCasaFarma2026!` | Painel admin |
| 6 | `/testing` como admin | Suite QA 10/10 |
| 7 | `www`/domínio | Redireciona para HTTPS |

Se o primeiro pedido demorar 0,5–1 s, é o Neon a acordar (scale-to-zero).

---

## 6. Atualizações

```bash
git add .
git commit -m "feat: ..."
git push origin main
```

A Vercel reconstrói e publica automaticamente. Para alterações de schema:

```bash
# 1. criar a migração em desenvolvimento
bun run db:migrate

# 2. aplicá-la ao Neon antes do deploy
DATABASE_URL="<DIRECT_URL>" bunx prisma migrate deploy

# 3. push (a Vercel publica o código novo)
git push origin main
```

Migrações destrutivas devem ser feitas em dois releases (*expand → contract*)
para permitir reverter a aplicação sem reverter a BD.

---

## 7. Desligar o modo demo

Quando a apresentação terminar, ou se a URL for partilhada com dados sensíveis:

1. Na Vercel, definir `ALLOW_DEMO_SEED=false` (ou remover a variável) e
   redeploy.
2. Opcionalmente, remover as contas demo da BD:

```sql
DELETE FROM users
WHERE email IN (
  'admin@casafarma.ao',
  'central.luanda@casafarma.ao',
  'talatona.saude@casafarma.ao',
  'viana.vida@casafarma.ao',
  'benguela.central@casafarma.ao',
  'huambo.bemestar@casafarma.ao',
  'utente@casafarma.ao'
);
```

> As farmácias têm relações `Restrict`; apague primeiro os dados dependentes ou
> use uma base nova para produção.

---

## 8. Limites e riscos do plano grátis

| Limite | Impacto |
|---|---|
| Vercel Hobby: uso **não comercial** | Para demo/portfólio é aceitável; produto comercial exige Pro |
| Neon Free: 1 GB por projeto, 100 CU-h/mês | Suficiente para demo; receitas em Data URL consomem espaço |
| Neon suspende por inatividade | Primeiro pedido mais lento (~0,5–1 s) |
| Funções serverless | Sem processos persistentes; nada de `Map`/memória entre pedidos |
| `ALLOW_DEMO_SEED=true` | Logins demo e `/testing` ficam públicos |
| Dados simulados | Pagamentos, SMS/WhatsApp e storage não são reais |

**Nunca** coloque dados pessoais reais, receitas reais ou credenciais de
produção nesta instância.

---

## 9. Resolução de problemas

| Sintoma | Causa provável | Correção |
|---|---|---|
| `P1001: Can't reach database server` | URL errada, Neon suspenso ou falta `sslmode=require` | Copiar novamente o URL pooled; abrir o Neon para acordar |
| `prepared statement "s0" already exists` | Pooler em modo transaction sem `pgbouncer=true` | Acrescentar `&pgbouncer=true` ao `DATABASE_URL` |
| `PrismaClientInitializationError` no build | Cliente não gerado | Confirmar `vercel-build` nos logs; `prisma generate` antes de `next build` |
| Login devolve 500 | `JWT_SECRET` ausente | Definir a variável e redeploy |
| Atalhos demo não aparecem | `ALLOW_DEMO_SEED` falso ou palavra-passe alterada | Definir `true` (demo) ou usar credenciais reais |
| `/api/health` devolve 503 | BD inacessível ou configuração em falta | Ver `checks.database` e `checks.config` na resposta |
| Build falha por memória | `embedded-postgres`/devDependencies | A Vercel instala devDependencies no build; se persistir, usar `NODE_OPTIONS=--max-old-space-size=4096` |
| 404 em rotas dinâmicas | Deploy antigo/incompleto | Fazer redeploy e confirmar o commit publicado |

---

## 10. Checklist final

- [ ] Neon criado e URLs pooled/direct guardados.
- [ ] `migrate deploy` e `db:seed` executados contra o URL direto.
- [ ] `DATABASE_URL` na Vercel usa o URL pooled com `pgbouncer=true`.
- [ ] `JWT_SECRET` forte e diferente do local.
- [ ] `NEXT_PUBLIC_SITE_URL` correto.
- [ ] `/api/health` a 200.
- [ ] Três logins testados.
- [ ] `ALLOW_DEMO_SEED` consciente (true só em demo).
- [ ] Nenhum dado real na base.
- [ ] README/equipa informados de que é uma demonstração.
