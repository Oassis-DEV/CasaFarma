# Operação e implantação — CasaFarma

Runbook da versão 1: ambientes, variáveis, migrações, primeiro deploy, releases,
backups, monitorização, rollback e resposta a incidentes.

> **Testes:** [`docs/TESTING.md`](./TESTING.md) ·
> **Requisitos e arquitetura:** [`docs/REQUISITOS.md`](./REQUISITOS.md) ·
> **Backlog:** [`docs/V1_GAPS.md`](./V1_GAPS.md) ·
> **Demo grátis (Vercel + Neon):** [`docs/DEPLOY_FREE.md`](./DEPLOY_FREE.md)

---

## 1. Topologia

A aplicação é um **monólito modular Next.js 16** com **PostgreSQL** obrigatório.
Não há Dockerfile nem manifesto de plataforma no repositório; o artefacto é o
build do Next (`bun run build`) servido por `bun run start`/`next start`.

| Componente | Desenvolvimento | Produção |
|---|---|---|
| Aplicação | `next dev` em `:3000` | build + `next start` atrás de TLS |
| Base de dados | `embedded-postgres` em `:5433` (`.pgdata`) | PostgreSQL gerido (Neon, Supabase, RDS, Azure) |
| Ficheiros | Data URLs (receita) | Recomendado object storage (V1-004) |
| CI | local | GitHub Actions (`.github/workflows/ci.yml`) |
| Monitorização | consola | `/api/health` + `ERROR_WEBHOOK_URL` |

**Opções de alojamento**

1. **Vercel + PostgreSQL gerido** — menor esforço; usar o URL *pooled* em
   runtime e o URL *direto* para migrações.
2. **VPS (Node 22 LTS) + PostgreSQL gerido** — `systemd`/PM2, Caddy ou Nginx
   como reverse proxy com TLS, `DATABASE_URL` privado.
3. **Contentor gerido (Cloud Run, Fly.io, Render)** — precisa de Dockerfile
   próprio (não incluído); health check aponta para `/api/health`.

> O `embedded-postgres` é `devDependency` e **nunca** deve correr em produção.

---

## 2. Variáveis de ambiente

Copiar `.env.example` para `.env` no servidor (ou configurar no painel da
plataforma). Prisma e Next leem o mesmo `.env`.

| Variável | Obrigatória | Produção | Notas |
|---|---|---|---|
| `DATABASE_URL` | Sim | Sim | PostgreSQL com TLS; runtime pode usar pooler |
| `JWT_SECRET` | Sim | Sim | ≥ 32 bytes aleatórios (`openssl rand -base64 48`); ausência falha em produção |
| `NODE_ENV` | — | `production` | Ativa cookie `secure` e CSP estrita |
| `NEXT_PUBLIC_SITE_URL` | Não | Recomendada | `https://casafarma.ao`; usado em `metadataBase` |
| `ALLOW_DEMO_SEED` | Não | **Nunca definir** | Só `true` em ambientes descartáveis |
| `RATE_LIMIT_MULTIPLIER` | Não | **Não definir** | Fora de produção multiplica por 5 |
| `ERROR_WEBHOOK_URL` | Não | Recomendada | Recebe erros de servidor em JSON |
| `APP_VERSION` | Não | Recomendada | Exposta em `/api/health` |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_PHONE` / `ADMIN_NAME` / `ADMIN_NIF` | Só no bootstrap | Só no bootstrap | Consumidas por `db:create-admin`; remover depois |

**Regras**

- Nunca versionar `.env` (já está no `.gitignore`).
- Segredos diferentes por ambiente; rodar `JWT_SECRET` invalida todas as sessões.
- Em produção, `ALLOW_DEMO_SEED` ausente significa: sem contas demo, sem atalhos
  no login, sem Centro de Testes.

---

## 3. Preparação da base de dados

### 3.1 Criar a base

```sql
CREATE DATABASE casafarma;
CREATE USER casafarma_app WITH PASSWORD '...';
GRANT CONNECT ON DATABASE casafarma TO casafarma_app;
\c casafarma
GRANT USAGE, CREATE ON SCHEMA public TO casafarma_app;
```

Para produção, prefira um utilizador de migração separado do utilizador de
runtime e limites de ligação explícitos.

### 3.2 Aplicar migrações

```bash
bun install
bunx prisma generate
bunx prisma migrate deploy
```

Com URL *pooled* em runtime e URL *direta* para migrações:

```bash
DATABASE_URL="$DIRECT_DATABASE_URL" bunx prisma migrate deploy
```

`prisma migrate deploy` é **forward-only**. Nunca editar migrações já aplicadas;
criar uma nova em desenvolvimento com `bun run db:migrate`.

### 3.3 Administrador inicial

Nunca semear demonstração em produção. Criar apenas o admin:

```bash
ADMIN_EMAIL="admin@dominio.ao" \
ADMIN_PASSWORD='<senha-forte>' \
ADMIN_PHONE="+244923000000" \
ADMIN_NAME="Administrador CasaFarma" \
ADMIN_NIF="0054321980" \
bun run db:create-admin
```

- O script cria **apenas** o utilizador `ADMIN` (sem farmácias, produtos ou
  encomendas).
- Repetir o comando com o mesmo e-mail atualiza a palavra-passe e incrementa
  `sessionVersion`, revogando sessões antigas.
- Remover as variáveis `ADMIN_*` do ambiente depois do bootstrap.

### 3.4 Verificação

```bash
bun run db:smoke        # invariantes da camada de dados
bunx prisma migrate status
```

Em produção, `db:smoke` cria e remove registos; execute apenas se for aceitável
(ambiente de pré-produção) ou adapte um smoke read-only.

---

## 4. Build e arranque

```bash
bun install
bunx prisma generate
bun run build
bun run start
```

Notas:

- `prisma generate` tem de correr **antes** do build (o CI faz isso
  explicitamente).
- `next start` usa `PORT` (por omissão 3000). O reverse proxy termina TLS e
  encaminha para essa porta.
- O repositório tem `package-lock.json`; o CI usa `bun install`. **Escolha um
  gestor e fixe-o** (recomendado: versionar `bun.lock` e usar
  `bun install --frozen-lockfile`, ou padronizar `npm ci`). Sem lockfile
  determinístico, dois builds podem resolver versões diferentes.

### 4.1 Reverse proxy (exemplo Caddy)

```caddyfile
casafarma.ao {
    encode zstd gzip
    reverse_proxy 127.0.0.1:3000
    header {
        Strict-Transport-Security "max-age=63072000; includeSubDomains; preload"
    }
}
```

Os restantes cabeçalhos (CSP, `X-Frame-Options`, `nosniff`,
`Referrer-Policy`, `Permissions-Policy`) já são emitidos por `next.config.ts`.

---

## 5. Pipeline de entrega

### 5.1 O que o CI faz hoje

`.github/workflows/ci.yml`, em cada push para `main` e em pull requests:

1. PostgreSQL 16 como serviço.
2. `bun install` → `prisma generate` → `migrate deploy`.
3. Seed de demonstração (`ALLOW_DEMO_SEED=true`, apenas CI).
4. `tsc --noEmit` → ESLint → `next build` → `db:smoke`.

**O CI não faz deploy.** Para automatizar, adicionar um job dependente de
`quality` que:

1. Faça build do artefacto (ou `vercel deploy --prod`).
2. Aplique `prisma migrate deploy` com o URL direto do ambiente.
3. Reinicie a aplicação.
4. Faça smoke a `/api/health` e a uma rota pública.

### 5.2 Ordem de release

1. **Backup** antes de migrar (ver secção 6).
2. **Migrar** com a versão nova do schema (compatível para trás).
3. **Publicar** a aplicação.
4. **Verificar** `/api/health`, login e catálogo.
5. **Monitorizar** 15–30 minutos (erros 5xx, latência, ligações à BD).

Migrações destrutivas (drop/rename) devem seguir o padrão *expand → migrate →
contract* em dois releases, para permitir rollback da aplicação sem rollback da
BD.

### 5.3 Rollback

| Situação | Ação |
|---|---|
| Erro na aplicação, BD compatível | Republicar o artefacto anterior |
| Migração incompatível | Reverter código **e** restaurar backup; migrações não são reversíveis automaticamente |
| Dados corrompidos | Parar escritas, restaurar backup, reconciliar |

---

## 6. Backup e restauro

### 6.1 Scripts incluídos

```bash
# Requer pg_dump no PATH ou PG_DUMP apontado para o executável
bun run db:backup

# Requer pg_restore; substitui os dados da BD alvo
bun run db:restore -- .backups/casafarma-YYYYMMDD-HHMMSS.dump --yes
```

Os ficheiros ficam em `.backups/` (ignorado pelo git). Em Windows local, sem
`pg_dump`/`pg_restore`, use o contentor/ferramentas do fornecedor ou execute o
backup a partir de Linux/CI.

### 6.2 Política recomendada

| Camada | Frequência | Retenção | Onde |
|---|---|---|---|
| PITR do fornecedor | contínua | 7–30 dias | Neon/Supabase/RDS |
| Snapshot lógico (`db:backup`) | diário | 30 dias | Object storage encriptado |
| Snapshot semanal | semanal | 12 semanas | Região diferente |
| Teste de restauro | trimestral | — | Ambiente descartável |

- Encriptar backups em repouso e em trânsito.
- Guardar fora do servidor de aplicação.
- Testar o restauro e registar data, duração e responsável.
- Proteger dados pessoais: os backups estão sujeitos à política de retenção
  publicada em `/legal/privacy`.

---

## 7. Monitorização e observabilidade

| Sinal | Como | Alerta sugerido |
|---|---|---|
| Disponibilidade | `GET /api/health` (200/503) | 2 falhas consecutivas |
| Latência da BD | `checks.database.latencyMs` | > 500 ms sustentado |
| Erros 5xx | Logs JSON + `ERROR_WEBHOOK_URL` | > 1% durante 5 min |
| Processo | Uptime do serviço/plataforma | reinício inesperado |
| Pool de ligações | Métricas do fornecedor | > 80% do limite |
| Backups | Job diário | falha ou ausência > 24 h |
| Certificado TLS | Renovação automática | < 14 dias |

`instrumentation.ts` regista erros em JSON e **redige** e-mails, telefones,
UUIDs e números longos; nunca inclui cabeçalhos com cookies. Não substitui um
APM, mas permite alertas simples por webhook.

---

## 8. Hardening de produção

- [ ] `NODE_ENV=production`.
- [ ] `JWT_SECRET` forte, exclusivo e roteado periodicamente.
- [ ] `ALLOW_DEMO_SEED` ausente e nenhuma conta demo na BD (query em TESTING 5.11).
- [ ] `RATE_LIMIT_MULTIPLIER` não definido.
- [ ] PostgreSQL com TLS obrigatório, IP allowlist/VPC e utilizador dedicado.
- [ ] Backups automáticos e restauro testado.
- [ ] `NEXT_PUBLIC_SITE_URL` e DNS corretos.
- [ ] `/testing` inacessível (depende do modo demo desligado).
- [ ] Termos/Privacidade/Cookies revistos por jurídico e MINSA.
- [ ] Documentos de farmácia reais (alvará, licença MINSA, OFA) — os do seed são exemplos.
- [ ] Integrações externas contratadas: EMIS/Multicaixa, SMS/WhatsApp, object storage.
- [ ] Monitorização e on-call definidos.
- [ ] Plano de resposta a incidentes e contacto de segurança publicados.

---

## 9. Resposta a incidentes

1. **Confirmar** impacto com `/api/health` e logs.
2. **Conter**: desativar a funcionalidade afetada, revogar segredos ou bloquear
   tráfego, conforme o caso.
3. **Preservar evidência**: não apagar `audit_logs`; exportar logs relevantes.
4. **Recuperar**: rollback da aplicação, restauro de BD ou correção forward.
5. **Comunicar**: utilizadores afetados e, se houver dados pessoais, cumprir os
   prazos legais aplicáveis.
6. **Pós-incidente**: causa raiz, ação corretiva, teste de regressão e
   atualização deste runbook.

### Contactos e responsabilidades

| Área | Responsável | Notas |
|---|---|---|
| Aplicação | Equipa CasaFarma | deploy, erros, rollback |
| Base de dados | Equipa CasaFarma / fornecedor | backups, PITR, performance |
| Jurídico/Privacidade | Jurídico | termos, retenção, titulares |
| Regulatório | MINSA/ARMED | licenças e receitas |
| Pagamentos | EMIS/Multicaixa | liquidação e reconciliação |
| Notificações | Fornecedor SMS/WhatsApp | entrega e falhas |

---

## 10. Checklist de go-live

- [ ] CI verde e artefacto identificado por commit/tag.
- [ ] Migrações aplicadas e `migrate status` limpo.
- [ ] Admin criado por `db:create-admin`; `ADMIN_*` removidas do ambiente.
- [ ] Nenhuma conta demo; `ALLOW_DEMO_SEED` ausente.
- [ ] `JWT_SECRET` e `DATABASE_URL` configurados no gestor de segredos.
- [ ] Backups automáticos ativos e restauro testado.
- [ ] `/api/health` a 200 e monitorizado.
- [ ] Domínio, TLS, CSP e cabeçalhos validados.
- [ ] Fluxos de utente, farmácia e admin testados em pré-produção (TESTING 6).
- [ ] Documentos legais e regulatórios aprovados.
- [ ] Suporte e contactos operacionais publicados.
- [ ] Plano de rollback conhecido pela equipa.
