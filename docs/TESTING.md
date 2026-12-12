# Testes e QA — CasaFarma

Plano de testes da versão 1. Cobre verificação automatizada, inspeção da base
de dados, testes funcionais por módulo, testes negativos de segurança,
acessibilidade e o checklist de release.

> **Fonte de verdade dos requisitos:** [`docs/REQUISITOS.md`](./REQUISITOS.md).
> **Backlog e estado:** [`docs/V1_GAPS.md`](./V1_GAPS.md).
> **Operação e deploy:** [`docs/OPERATIONS.md`](./OPERATIONS.md).

---

## 1. Âmbito

| Camada | O que é testado |
|---|---|
| Dados | Esquema, migrações, seed idempotente, invariantes de stock e totais |
| Domínio | Validadores angolanos, hash de senha, tokens, taxas, pagamentos, notificações |
| Aplicação | Server actions: sessão, papel, propriedade, validação, revalidação |
| Apresentação | Fluxos por persona, estados de erro, acessibilidade, responsividade |
| Infraestrutura | CSP/cabeçalhos, health check, rate limiting, logs, backup/restauro |

**Fora do âmbito automatizado:** E2E de browser (não existe Playwright), carga
distribuída, teste de caos e integração real com EMIS/SMS/WhatsApp/storage —
ver secção 12.

---

## 2. Preparação do ambiente

```bash
bun install
bun run db:dev          # PostgreSQL 16 embutido em localhost:5433
bun run db:deploy       # aplica prisma/migrations
bun run db:seed         # dados de demonstração (idempotente)
bun run dev             # http://localhost:3000
```

Para começar de zero:

```bash
bun run db:reset        # prisma migrate reset --force (apaga e volta a semear)
```

Variáveis mínimas para testes locais (`.env`):

```env
DATABASE_URL="postgresql://casafarma:casafarma@localhost:5433/casafarma?schema=public"
JWT_SECRET="teste-local-apenas"
# RATE_LIMIT_MULTIPLIER=1   # opcional: ativa o limite real, sem o multiplicador de dev
```

> Fora de produção o rate limit é multiplicado por 5 (ver
> `lib/security/rateLimit.ts`). Defina `RATE_LIMIT_MULTIPLIER=1` para testar
> bloqueios sem esperar 15 minutos.

---

## 3. Dados de teste

### 3.1 Credenciais de demonstração

Só existem com o seed e com `demoModeEnabled()` ativo. Em produção não são
semeadas nem mostradas no login.

| Perfil | Identificador | Palavra-passe | Estado |
|---|---|---|---|
| Utente | `utente@casafarma.ao` | `Utente2026!` | ativo |
| Utente (telefone) | `+244 933 555 666` | `Utente2026!` | login por telefone normalizado |
| Farmácia aprovada | `central.luanda@casafarma.ao` | `Farmacia2026!` | `APPROVED` |
| Farmácia aprovada | `talatona.saude@casafarma.ao` | `Farmacia2026!` | `APPROVED` |
| Farmácia pendente | `viana.vida@casafarma.ao` | `Farmacia2026!` | `PENDING` |
| Farmácia pendente | `benguela.central@casafarma.ao` | `Farmacia2026!` | `PENDING` |
| Farmácia rejeitada | `huambo.bemestar@casafarma.ao` | `Farmacia2026!` | `REJECTED` |
| Administrador | `admin@casafarma.ao` | `AdminCasaFarma2026!` | ativo |

> As palavras-passe são validadas contra o hash da BD antes de aparecerem no
> formulário (`lib/auth/demoCredentials.ts`). Se alterar a palavra-passe de uma
> conta demo, o atalho correspondente desaparece.

### 3.2 Inventário esperado após `db:seed`

| Entidade | Quantidade | Observações |
|---|---|---|
| `users` | 11 | 1 admin, 5 farmácias, 5 utentes |
| `pharmacy_profiles` | 5 | 2 `APPROVED`, 2 `PENDING`, 1 `REJECTED` |
| `products` | 12 | 7 na Central de Luanda, 5 na Talatona Saúde |
| `orders` | 6 | estados `PENDING`, `PREPARING`, `READY_FOR_DELIVERY`, `COMPLETED` |
| `order_items` | 8 | snapshot de produto (sem FK para `products`) |
| `delivery_zones` | 5 | 4 zonas operacionais + Cacuaco/Cazenga |
| `addresses` | 3 | 2 do utente principal, 1 de outro utente |
| `audit_logs` | 4 | gerados pelo seed/pela operação |
| `rate_limit_buckets` | 5 | pode variar; limpos pelo TTL |

> Os números podem crescer com o uso. O smoke test valida invariantes, não
> contagens fixas, exceto o mínimo de 10 produtos ativos.

### 3.3 Identificadores úteis

| Recurso | ID |
|---|---|
| Farmácia aprovada principal | `pharm-profile-approved-01` |
| Farmácia aprovada secundária | `pharm-profile-approved-02` |
| Farmácia pendente | `pharm-profile-pending-03` |
| Farmácia rejeitada | `pharm-profile-rejected-04` |
| Utente principal | `customer-user-01` |
| Encomendas seed | `ord-001` … `ord-004` |
| Encomenda com receita aprovada | `ord-001` (`CF-AO-2026-00492`) |
| Encomenda paga/concluída | `ord-004` (`CF-AO-2026-00210`) |

### 3.4 Zonas de entrega e taxas

| Zona | Província | Taxa | Tempo |
|---|---|---|---|
| Luanda Centro | Luanda | 1 000 Kz | 30–60 min |
| Talatona & Arredores | Luanda | 1 500 Kz | 45–90 min |
| Belas & Kilamba | Luanda | 2 000 Kz | 1–2 h |
| Viana & Polo Industrial | Luanda | 2 500 Kz | 1h30–2h30 |
| Cacuaco & Cazenga | Luanda | 2 200 Kz | 1h30–2h30 |
| Fora das zonas | — | 3 500 Kz | fallback provincial |

`STORE_PICKUP` (click & collect) tem taxa 0.

---

## 4. Verificações automatizadas

Executar por esta ordem. Qualquer falha bloqueia o release.

| # | Comando | Cobre | Esperado |
|---|---|---|---|
| 1 | `bunx prisma generate` | Cliente Prisma coerente com o schema | sem erros |
| 2 | `bunx prisma migrate deploy` | Migrações versionadas aplicáveis de zero | sem deriva de schema |
| 3 | `bun run db:seed` | Seed idempotente | segunda execução não duplica |
| 4 | `bun run db:smoke` | Repositório: login, catálogo, stock, cancelamento, moradas | `Smoke test da camada de dados: OK` |
| 5 | `bunx tsc --noEmit` | Contratos TypeScript | 0 erros |
| 6 | `bunx eslint .` | Regras do projeto | 0 erros |
| 7 | `bun run build` | Build de produção, RSC, PPR | conclui |
| 8 | `bun run start` | Servidor de produção | `/api/health` → `200` |
| 9 | QA embutida | Ver 4.1 | 10/10 verdes |

### 4.1 Suite de QA embutida

`app/actions/testing.ts` → `runAutomatedQaSuiteAction`, acessível em `/testing`
com sessão de administrador quando o modo demo está ativo.

| ID | Verificação |
|---|---|
| qa-01 | PBKDF2-SHA512 + comparação timing-safe |
| qa-02 | Assinatura HMAC-SHA256 e rejeição de token adulterado |
| qa-03 | Normalização de telefone angolano |
| qa-04 | NIF de 10 dígitos e política de senha |
| qa-05 | Obrigatoriedade de alvará, licença MINSA e OFA |
| qa-06 | Taxas calculadas a partir das zonas na BD |
| qa-07 | Referência EMIS, MCX Express e troco |
| qa-08 | Catálogo apenas com farmácias `APPROVED` |
| qa-09 | Stock: criação → decréscimo → cancelamento → reposição |
| qa-10 | Templates SMS/WhatsApp |

> A suite cria e remove os seus próprios registos. Se falhar a meio, confirme
> que não ficou uma encomenda `CF-QA-*` órfã.

### 4.2 CI

`.github/workflows/ci.yml` corre contra PostgreSQL 16 num serviço Docker:
install → `prisma generate` → `migrate deploy` → seed com
`ALLOW_DEMO_SEED=true` → `tsc` → ESLint → build → smoke. O CI **não** faz
deploy; ver `docs/OPERATIONS.md`.

---

## 5. Verificação direta da base de dados

Ligar com `psql "$DATABASE_URL"` (ou `bun run db:studio` para inspeção visual).
As tabelas usam nomes snake_case (`users`, `pharmacy_profiles`, `orders`, …).

### 5.1 Contagens e estados

```sql
SELECT role, count(*) FROM users GROUP BY role ORDER BY role;
SELECT "statusVerificacao", count(*) FROM pharmacy_profiles GROUP BY 1;
SELECT status, count(*) FROM orders GROUP BY 1;
SELECT count(*) FROM products WHERE "isActive";
```

### 5.2 Integridade de totais (deve devolver 0 linhas)

```sql
SELECT o.id, o.subtotal, o."deliveryFee", o."totalAmount", SUM(oi.subtotal) AS itens
FROM orders o
JOIN order_items oi ON oi."orderId" = o.id
GROUP BY o.id
HAVING o.subtotal <> SUM(oi.subtotal)
    OR o.subtotal + o."deliveryFee" <> o."totalAmount";
```

### 5.3 Stock nunca negativo

```sql
SELECT id, name, stock FROM products WHERE stock < 0;
```

### 5.4 Catálogo público sem farmácias não aprovadas

```sql
SELECT p.id, p.name, pp."statusVerificacao"
FROM products p
JOIN pharmacy_profiles pp ON pp.id = p."pharmacyId"
WHERE p."isActive" AND pp."statusVerificacao" <> 'APPROVED';
```

> Pode devolver linhas na BD (produtos de farmácias pendentes), mas **nenhuma**
> deve aparecer em `/marketplace`. A query equivalente ao catálogo é
> `db.product.listActiveWithPharmacy()`.

### 5.5 Uma morada predefinida por utilizador (0 linhas)

```sql
SELECT "userId", count(*)
FROM addresses
WHERE "isDefault"
GROUP BY "userId"
HAVING count(*) > 1;
```

### 5.6 Consentimento legal registado (0 linhas)

```sql
SELECT count(*) FROM users
WHERE "termsAcceptedAt" IS NULL OR "termsVersion" IS NULL;
```

### 5.7 Encomendas com receita coerente

```sql
SELECT id, "requiresPrescription", "prescriptionStatus", "prescriptionUrl"
FROM orders
WHERE "requiresPrescription" AND "prescriptionUrl" IS NULL;

SELECT id, "prescriptionStatus", "prescriptionValidatedAt", "prescriptionValidatedBy"
FROM orders
WHERE "prescriptionStatus" IN ('APPROVED', 'REJECTED')
  AND ("prescriptionValidatedAt" IS NULL OR "prescriptionValidatedBy" IS NULL);
```

### 5.8 Sessões revogadas

`users."sessionVersion"` incrementa em logout global, alteração de palavra-passe
e suspensão. Um cookie antigo deixa de validar no `proxy.ts`.

```sql
SELECT email, "sessionVersion", "isActive" FROM users ORDER BY email;
```

### 5.9 Rate limiting

```sql
SELECT key, count, "blockedUntil", "updatedAt"
FROM rate_limit_buckets
ORDER BY "updatedAt" DESC
LIMIT 20;
```

As chaves são hashes; não devem conter IPs, e-mails ou telefones em claro.

### 5.10 Auditoria

```sql
SELECT "createdAt", action, "entityType", "entityId", "actorId"
FROM audit_logs
ORDER BY "createdAt" DESC
LIMIT 20;
```

A tabela é append-only por convenção: nenhum código de aplicação faz `UPDATE`
ou `DELETE`. Verifique também que não há segredos nos metadados.

### 5.11 Produção: ausência de contas demo

```sql
SELECT email FROM users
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

Esperado: 0 linhas. Se existirem, a base foi semeada com `ALLOW_DEMO_SEED=true`.

---

## 6. Testes funcionais por módulo

Legenda: **P** = passo, **E** = resultado esperado.

### 6.1 Autenticação e registo (`RF-AUT`)

| # | P | E |
|---|---|---|
| A1 | Abrir `/auth/login` | Três separadores: Utente, Farmácia, Auditor |
| A2 | Login utente por e-mail | Redireciona para `/dashboard/customer` |
| A3 | Login utente por `+244 933 555 666` | Mesmo resultado (normalização) |
| A4 | Login com palavra-passe errada | Mensagem genérica, sem revelar se a conta existe |
| A5 | 8 tentativas falhadas seguidas | 429 com tempo de espera; conta temporariamente bloqueada |
| A6 | Login farmácia `PENDING` | Entra, mas é encaminhada para `/dashboard/pharmacy/pending-approval` |
| A7 | Login farmácia `REJECTED` | Bloqueada com motivo |
| A8 | Login admin com e-mail não autorizado | Recusado, mesmo com credenciais válidas |
| A9 | Registo de utente sem aceitar termos | Bloqueado com erro no campo de consentimento |
| A10 | Registo de farmácia sem alvará/licença/OFA | Bloqueado com erros por campo |
| A11 | Registo com NIF/telefone duplicado | Erro compreensível, sem stack trace |
| A12 | Logout | Cookie limpo, `/dashboard` redireciona para login |

### 6.2 Controlo de acesso (`RF-RBAC`)

| # | P | E |
|---|---|---|
| R1 | `/dashboard/customer` sem sessão | Redireciona para `/auth/login` |
| R2 | `/dashboard/admin` como utente | Redireciona/403, nunca renderiza |
| R3 | `/dashboard/pharmacy` como utente | Idem |
| R4 | `/dashboard/customer` como farmácia | Idem |
| R5 | `/testing` como utente ou farmácia | Bloqueado no proxy, na página e nas ações |
| R6 | `/orders/{id}` de outro utente | 404, não 403 com dados |
| R7 | `/orders/{id}/invoice` de outro utente | 404 |
| R8 | Server action de farmácia com `orderId` de outra farmácia | `success:false`, sem mutação |
| R9 | Cookie adulterado | Sessão inválida, redireciona |
| R10 | Sessão antiga após alteração de palavra-passe | Invalidada (`sessionVersion`) |

### 6.3 Catálogo e produto (`RF-CAT`, `RF-PRO`)

| # | P | E |
|---|---|---|
| C1 | `/marketplace` | Apenas produtos ativos de farmácias `APPROVED` |
| C2 | Pesquisar por nome, DCI e categoria | Filtra sem recarregar a página |
| C3 | Filtrar “Com receita” | Só MSRM |
| C4 | Abrir produto | Preço, stock, farmácia, Dosagem, Apresentação e aviso MSRM |
| C5 | Abrir farmácia em `/pharmacies/{id}` | Licenças, RT/OFA, morada e produtos ativos |
| C6 | Farmácia `PENDING`/`REJECTED` por URL direto | 404 |
| C7 | Produto esgotado | Botão de compra desativado com explicação |
| C8 | Adicionar ao carrinho | Contador atualiza; persiste após reload |

### 6.4 Carrinho e checkout (`RF-CAR`, `RF-CHE`)

| # | P | E |
|---|---|---|
| K1 | Alterar quantidade | Subtotal recalculado no cliente **e** no servidor |
| K2 | Quantidade acima do stock | Bloqueado com mensagem |
| K3 | Checkout com morada predefinida | Formulário pré-preenchido |
| K4 | Entrega ao domicílio em zona ativa | Taxa correta (ex.: Talatona 1 500 Kz) |
| K5 | Entrega ao domicílio sem zona ativa | Checkout recusa; não há fallback estático |
| K6 | Click & collect | Taxa 0 e farmácia como ponto de recolha |
| K7 | Produto MSRM sem receita | Bloqueado |
| K8 | Receita > 5 MB ou MIME inválido | Rejeitada antes do upload |
| K9 | Checkout válido | Encomenda criada, stock decrementado, pagamento gerado, redireciona para sucesso |
| K10 | Duplo clique em “Confirmar” | Não cria duas encomendas |
| K11 | Falha de stock concorrente | Transação reverte; nenhuma encomenda parcial |

### 6.5 Pagamentos (`RF-PAG`)

| # | P | E |
|---|---|---|
| P1 | Multicaixa Express | Referência e telefone apresentados |
| P2 | Multicaixa Referência | Entidade e referência no formato `NNN NNN NNN` |
| P3 | Numerário na entrega | Troco calculado corretamente |
| P4 | Confirmar pagamento (QA/admin) | Estado `isPaid`, data e referência persistidos |
| P5 | Cancelar encomenda paga | Reembolso registado com data |
| P6 | Cancelar encomenda não paga | Sem reembolso |

> P1–P3 são simulação local. A liquidação real depende de EMIS/Multicaixa (V1-002).

### 6.6 Receita médica (`RF-RX`)

| # | P | E |
|---|---|---|
| X1 | Utente submete receita no checkout | Fica `PENDING_VALIDATION` |
| X2 | Farmácia abre a receita | Imagem/PDF visível no modal |
| X3 | Farmácia aprova | `APPROVED`, validador e data registados |
| X4 | Farmácia rejeita | `REJECTED` + motivo obrigatório |
| X5 | Utente consulta `/dashboard/customer/prescriptions` | Estado, motivo e pré-visualização |
| X6 | Encomenda MSRM sem validação | Não avança para preparação |

### 6.7 Encomendas do utente (`RF-ORD`)

| # | P | E |
|---|---|---|
| O1 | `/orders` | Lista apenas encomendas do próprio |
| O2 | Detalhe | Itens, totais, morada, pagamento e histórico |
| O3 | Cancelar encomenda permitida | Estado `CANCELLED`, stock reposto |
| O4 | Cancelar encomenda terminal | Bloqueado |
| O5 | Abrir recibo `/orders/{id}/invoice` | Dados completos, imprimível |
| O6 | Imprimir | Layout sem navegação nem botões |
| O7 | Encomenda alheia | 404 |

### 6.8 Perfil e segurança (`RF-DCUS`, V1-011/012/014)

| # | P | E |
|---|---|---|
| U1 | Editar nome/telefone/NIF | Persiste e a sessão é reemitida |
| U2 | Telefone inválido | Erro de validação |
| U3 | Criar/editar/eliminar morada | Lista atualiza |
| U4 | Definir morada predefinida | Só uma por utilizador |
| U5 | Alternar notificações SMS/WhatsApp | Persiste em `users` |
| U6 | Alterar palavra-passe | Exige atual, valida força, revoga outras sessões |
| U7 | Palavra-passe atual errada | Recusada |
| U8 | Abrir `/dashboard/security` como utente | Redireciona para `/dashboard/customer/profile#seguranca` |
| U9 | Abrir `/dashboard/security` como farmácia/admin | Página dedicada |

### 6.9 Farmácia (`RF-INV`, `RF-FORD`)

| # | P | E |
|---|---|---|
| F1 | Criar produto | Aparece no inventário e, se a farmácia estiver aprovada, no catálogo |
| F2 | Editar preço/stock | Persiste; stock não pode ficar negativo |
| F3 | Desativar produto | Desaparece do catálogo |
| F4 | Filtro “Stock baixo” | Mostra apenas abaixo do limite |
| F5 | Encomenda `PENDING` → `PREPARING` | Permitido |
| F6 | `PREPARING` → `COMPLETED` | Bloqueado (transição inválida) |
| F7 | `READY_FOR_DELIVERY` → `COMPLETED` | Permitido |
| F8 | `COMPLETED` → qualquer | Bloqueado |
| F9 | Cancelar com motivo | Motivo guardado; stock reposto |
| F10 | Farmácia `PENDING` | Não acede a inventário/encomendas; vê estado de aprovação |

### 6.10 Administração e QA (`RF-ADM`, `RF-QA`, V1-006)

| # | P | E |
|---|---|---|
| D1 | Aprovar farmácia | `APPROVED`, `verifiedAt`/`verifiedById`, auditoria |
| D2 | Rejeitar/suspender | Motivo obrigatório, auditoria |
| D3 | Consultar auditoria | Filtros por ação/entidade/data |
| D4 | Exportar auditoria | CSV com os registos filtrados |
| D5 | Abrir `/testing` como admin | Painel QA completo |
| D6 | Executar suite | 10/10 verdes |
| D7 | Trocar persona | Sessão muda de papel sem perder o admin (quando aplicável) |
| D8 | Criar encomenda de teste | Dados coerentes e removíveis |
| D9 | Reset de dados de teste | Repõe o seed; nunca em produção |

### 6.11 Legal, erros e notificações (`RF-SITE`, `RF-NOT`, V1-007)

| # | P | E |
|---|---|---|
| L1 | `/legal/terms`, `/legal/privacy`, `/legal/cookies` | Conteúdo completo, `lang="pt"` |
| L2 | Registo | Consentimento com `TERMS_VERSION` (`2026-12`) |
| L3 | Rota inexistente | 404 com design do site e `noindex` |
| L4 | Erro de servidor | `app/error.tsx` / `global-error.tsx`, sem stack trace |
| L5 | Health check | `/api/health` → `200 {status:"ok"}`, DB latência |
| L6 | Pré-visualizar notificação | SMS e WhatsApp com número da encomenda |
| L7 | Falha de notificação | Não quebra a encomenda (best-effort) |

---

## 7. Testes negativos de segurança

| # | Cenário | Esperado |
|---|---|---|
| S1 | Aceder a `/dashboard/admin` sem cookie | Redireciona; nenhum HTML privado no corpo |
| S2 | Forjar cookie com `role: ADMIN` | Assinatura inválida → sessão rejeitada |
| S3 | Reutilizar cookie após logout | Rejeitado por `sessionVersion` |
| S4 | Alterar `orderId` numa ação de farmácia | `success:false`, sem alteração |
| S5 | Upload com MIME falso ou > 5 MB | Rejeitado |
| S6 | Injeção de HTML no nome/morada | Escape na renderização |
| S7 | Open redirect em parâmetro de retorno | Só caminhos internos aceites |
| S8 | Cabeçalhos HTTP | CSP, `X-Frame-Options: DENY`, HSTS, `nosniff`, Referrer-Policy |
| S9 | 30 POSTs de login do mesmo IP | 429 do proxy antes da ação |
| S10 | Consultar `rate_limit_buckets` | Sem PII em claro |
| S11 | Logs de erro | E-mails/telefones/UUIDs redigidos; sem cookies |
| S12 | `JWT_SECRET` ausente em produção | A aplicação recusa arrancar/emitir sessão |
| S13 | `/api/health` | Não expõe segredos nem stack traces |
| S14 | Fuga de produtos de farmácia pendente | Nenhum no HTML de `/marketplace` |

---

## 8. Acessibilidade, responsividade e design system

| # | Verificação | Critério |
|---|---|---|
| Y1 | Um `h1` por página | Confirmado no DOM |
| Y2 | Navegação só com teclado | Foco visível, ordem lógica, sem armadilhas |
| Y3 | Diálogos | `role="dialog"`, foco preso e devolvido |
| Y4 | Ícones | `aria-hidden` ou nome acessível |
| Y5 | Alvos de toque | ≥ 44×44 px (ex.: “Ver todas”) |
| Y6 | Contraste | WCAG AA em texto e estados |
| Y7 | Larguras 320 / 375 / 768 / 1024 / 1440 px | Sem overflow horizontal |
| Y8 | Cartões de produto | Botão “Adicionar” não transborda a 320 px |
| Y9 | Movimento reduzido | `prefers-reduced-motion` respeitado |
| Y10 | Estados | Cor + ícone + texto (nunca só cor) |
| Y11 | Lighthouse | ≥ 95 em Performance/A11y/Best Practices/SEO nas páginas-chave |
| Y12 | Design | Teal `#0B6B63`, sem sombras/blur/gradientes, ícones `lucide-react`, sem emojis |

---

## 9. Desempenho e fiabilidade

| # | Verificação | Alvo |
|---|---|---|
| N1 | `/marketplace` com 12 produtos | TTFB < 500 ms local |
| N2 | Navegação entre dashboard e catálogo | Sem bloqueio de UI; `loading.tsx` onde aplicável |
| N3 | Consultas | Índices em `products`, `orders`, `audit_logs`, `delivery_zones` |
| N4 | Pool de ligações | Sem esgotamento sob 50 pedidos concorrentes |
| N5 | Transação de checkout | Stock e encomenda atómicos |
| N6 | Seed repetido | Idempotente, sem duplicados |
| N7 | Migração de zero | `migrate deploy` aplica todas as migrações |
| N8 | Backup/restauro | `db:backup` + `db:restore` num ambiente descartável |
| N9 | Reinício da app | Dados permanecem (nada em `Map`/memória) |

---

## 10. Checklist de release

- [ ] CI verde no commit a publicar.
- [ ] `bun run db:smoke` OK contra uma BD migrada de zero.
- [ ] Suite QA 10/10.
- [ ] Fluxos A (utente), F (farmácia) e D (admin) executados manualmente.
- [ ] Nenhuma conta demo em produção (query 5.11).
- [ ] `ALLOW_DEMO_SEED` ausente/false em produção.
- [ ] `JWT_SECRET` forte e exclusivo do ambiente.
- [ ] `RATE_LIMIT_MULTIPLIER` não definido (produção usa 1).
- [ ] `NEXT_PUBLIC_SITE_URL` correto.
- [ ] Migrações aplicadas antes do arranque da nova versão.
- [ ] Backup recente e restauro testado.
- [ ] `/api/health` monitorizado.
- [ ] Termos/Privacidade revistos por jurídico e MINSA; `TERMS_VERSION` atualizado se o texto mudou.
- [ ] Responsividade 320–1440 px validada.
- [ ] Sem erros no console do browser nos fluxos principais.

---

## 11. Rastreabilidade resumida

| Requisito | Onde testar | Código principal |
|---|---|---|
| `RF-AUT` | 6.1, S1–S3 | `app/actions/auth.ts`, `lib/auth/*` |
| `RF-RBAC` | 6.2, S1–S3 | `proxy.ts`, `lib/auth/session.ts` |
| `RF-CAT` / `RF-PRO` | 6.3 | `app/marketplace/*`, `lib/db.ts` |
| `RF-CAR` / `RF-CHE` | 6.4 | `app/cart/*`, `app/actions/customer.ts`, `lib/cart/*` |
| `RF-PAG` | 6.5 | `lib/payments/*` |
| `RF-LOG` | 3.4, 6.4 | `lib/logistics/angolaDelivery.ts`, `lib/db.ts` |
| `RF-RX` | 6.6 | `app/actions/customer.ts`, `app/actions/pharmacy.ts` |
| `RF-ORD` / `RF-DCUS` | 6.7, 6.8 | `app/orders/*`, `app/dashboard/customer/*` |
| `RF-INV` / `RF-FORD` | 6.9 | `app/dashboard/pharmacy/*`, `app/actions/pharmacy.ts` |
| `RF-ADM` / `RF-QA` | 6.10 | `app/dashboard/admin/*`, `app/actions/testing.ts` |
| `RF-SITE` / `RF-NOT` | 6.11 | `app/legal/*`, `lib/notifications/*` |
| `RNF-SEC` | 7 | `lib/auth/crypto.ts`, `proxy.ts`, `next.config.ts` |
| `RNF-PRIV` | 5.6, 6.11 | `lib/legal.ts`, `app/legal/*` |
| `RNF-A11Y` / `RNF-DS` | 8 | `app/globals.css`, `components/ui/*` |
| `RNF-OBS` / `RNF-OPS` | 4, 9, 10 | `instrumentation.ts`, `app/api/health`, `scripts/*` |

---

## 12. Limitações conhecidas

| Limitação | Impacto | Mitigação |
|---|---|---|
| Sem Playwright/E2E | Regressões de fluxo dependem de QA manual | Checklist da secção 10; adicionar Playwright (ver V1_GAPS) |
| Pagamentos simulados | Não há liquidação real | V1-002; testar apenas o contrato e a idempotência |
| Notificações não enviadas | Templates validados, sem entrega | V1-003; testar formatação e tolerância a falhas |
| Receita em Data URL | Limite de 5 MB; sem retenção durável | V1-004; testar limites de MIME/tamanho |
| `pg_dump`/`pg_restore` ausentes no Windows local | Backup não testável na máquina de dev | Executar em CI/ambiente Linux (ver OPERATIONS) |
| `notFound()` sob PPR | Devolve HTTP 200 com corpo 404 | HTML tem `noindex`; validar visualmente |
| Sem teste de carga | Desempenho sob carga real desconhecido | Testar com k6/Artillery antes do lançamento |
