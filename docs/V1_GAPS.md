# CasaFarma — Backlog para a v1

**Versão:** 1.0  
**Data:** 8 de dezembro de 2026  
**Documento relacionado:** [`docs/REQUISITOS.md`](./REQUISITOS.md)  
**Estado atual:** protótipo funcional com persistência PostgreSQL; pagamentos, notificações e documentos ainda simulados.  
**Definição de v1:** um utente real consegue descobrir, encomendar, pagar, receber e acompanhar um medicamento; uma farmácia real consegue gerir stock, encomendas e receitas; um administrador consegue auditar e resolver incidentes; a operação é persistente, segura e observável.

---

## 1. Como usar este documento

- **P0** — bloqueador de lançamento. Sem isto não há v1 em produção.
- **P1** — funcionalidade necessária para a v1 ser completa.
- **P2** — melhoria posterior à v1.
- **Estado:** `Planeado`, `Em curso`, `Concluído`, `Bloqueado`.
- Cada item tem **critérios de aceitação** verificáveis e **pontos de implementação** no código.
- O Definition of Done global está na secção 5.

---

## 2. P0 — Bloqueadores de lançamento

| ID | Área | Lacuna | Critérios de aceitação | Pontos de implementação | Estado |
|---|---|---|---|---|---|
| V1-001 | Dados | Base em memória; dados perdem-se no restart/deploy | PostgreSQL em produção; migrações versionadas; seed idempotente; backup e restauro documentados; nenhuma rota depende de `Map` em runtime | `lib/db.ts`, `prisma/schema.prisma`, `prisma/migrations/*`, `.env` | **Concluído** |
| V1-002 | Pagamentos | Apenas referências simuladas | Pelo menos um método real (Multicaixa/EMIS) com criação de pagamento, webhook assinado, idempotência, reconciliação e reembolso | `lib/payments/*`, novo `app/api/webhooks/payments/route.ts`, `app/actions/customer.ts` | Planeado |
| V1-003 | Notificações | Templates gerados e registados, nunca enviados | Envio real por SMS/WhatsApp; opt-in; retry; registo de estado `SENT/FAILED`; nenhuma falha quebra a encomenda | `lib/notifications/*`, novo `lib/jobs/notifications.ts` | Planeado |
| V1-004 | Documentos | Receita em Data URL; documentos de farmácia por URL | Object storage com URLs assinadas; upload real de alvará/licença/receita; limite e verificação de MIME; retenção configurável | `app/actions/customer.ts`, `app/actions/auth.ts`, novo `app/api/uploads/route.ts`, `lib/storage/*` | Planeado |
| V1-005 | Autenticação | Sem verificação, recuperação ou revogação | Verificação de e-mail/telefone; recuperação de palavra-passe; alteração de palavra-passe; revogação de sessões; rate limit e lockout | `lib/auth/session.ts`, `app/actions/security.ts`, `app/dashboard/security`, `app/dashboard/customer/profile` | **Parcial** — palavra-passe, lockout e revogação de sessões concluídos; no utente a segurança está integrada no perfil; verificação e recuperação dependem de fornecedor de e-mail/SMS |
| V1-006 | Auditoria | Histórico de encomenda existe; não há log imutável de ações administrativas | Log de aprovação/rejeição/suspensão, alterações de estado, reembolsos e impersonação QA; consulta e exportação pelo admin | `lib/audit.ts`, `app/actions/auth.ts`, `app/actions/pharmacy.ts`, `app/actions/customer.ts`, `app/actions/testing.ts`, `app/dashboard/admin/audit` | **Concluído** |
| V1-007 | Legal | Sem Termos, Privacidade, Cookies ou consentimento | Páginas legais publicadas; consentimento no registo; política de retenção; pedido de acesso/eliminação | `app/legal/*`, `lib/legal.ts`, `app/actions/auth.ts`, `app/auth/register/*`, `prisma/schema.prisma` | **Concluído** — Termos/Privacidade/Cookies, consentimento obrigatório com versão registada (`termsVersion`) e prazos de retenção publicados; textos a validar pelo jurídico/MINSA antes do lançamento |
| V1-008 | Operação | Sem CI, monitorização, health check ou backups | CI a correr lint/tsc/build/QA; health check; error tracking; logs estruturados; backup testado | `.github/workflows/ci.yml`, `instrumentation.ts`, `app/api/health/route.ts`, `scripts/backup-db.ts`, `scripts/restore-db.ts` | **Parcial** — CI, health check, logs estruturados e scripts de backup concluídos; monitorização externa e teste de restauro dependem de infraestrutura |
| V1-009 | Segurança | Sem rate limiting em login/registo/checkout | Limite por IP/utilizador; resposta 429; bloqueio temporário; logs de tentativas | `lib/security/rateLimit.ts`, `proxy.ts`, `app/actions/auth.ts`, `app/actions/customer.ts`, `prisma/schema.prisma` | **Concluído** |
| V1-010 | Produção | Credenciais e dados de demonstração no seed | Produção sem contas demo; QA e preenchimento rápido desativados por omissão; administrador inicial criado por script próprio | `lib/auth/demoCredentials.ts`, `app/auth/login/page.tsx`, `app/actions/testing.ts`, `scripts/create-admin.ts`, `.env` | **Concluído** |

---

## 3. P1 — Funcionalidades necessárias para a v1

### 3.1 Conta do utente

| ID | Lacuna | Critérios de aceitação | Pontos de implementação | Estado |
|---|---|---|---|---|
| V1-011 | Sem edição de perfil | Utente edita nome, telefone e NIF; validação de telefone/NIF; sessão reemitida; feedback de sucesso | `app/dashboard/customer/profile/page.tsx`, `app/dashboard/customer/profile/ProfileForm.tsx`, `app/actions/profile.ts`, `lib/db.ts` | **Concluído** |
| V1-012 | Sem livro de endereços | Criar/editar/eliminar morada; definir predefinida; checkout pré-preenchido | `lib/db.ts` (`DbAddress`), `app/actions/profile.ts`, `app/dashboard/customer/addresses/*`, `app/cart/*` | **Concluído** |
| V1-013 | Sem histórico de receitas | Utente consulta receitas submetidas, estado de validação RT, motivo de rejeição e pré-visualização | `app/dashboard/customer/prescriptions/page.tsx`, `app/dashboard/customer/page.tsx` | **Concluído** |
| V1-014 | Sem preferências de notificação | Opt-in por SMS/WhatsApp; estado visível | `DbUser`, `app/actions/profile.ts`, `app/dashboard/customer/profile/NotificationPreferencesForm.tsx`, `lib/notifications/*` | **Concluído** |

### 3.2 Farmácias

| ID | Lacuna | Critérios de aceitação | Pontos de implementação | Estado |
|---|---|---|---|---|
| V1-015 | Sem página pública da farmácia | `/pharmacies/[id]` apenas para `APPROVED`; mostra licenças, RT/OFA, morada, estado e produtos ativos; link a partir do produto | novo `app/pharmacies/[pharmacyId]/page.tsx`, `ProductDetailClient.tsx`, `ProductCard.tsx` | **Concluído** |
| V1-016 | Sem horário de funcionamento | Horário por dia; estado aberto/fechado calculado; exibido na página pública e no checkout | `DbPharmacyProfile`, `lib/logistics/*`, `ProductDetailClient.tsx` | Planeado |
| V1-017 | Sem zonas de entrega por farmácia | Farmácia define províncias/municípios e taxa; checkout valida a zona | `DbPharmacyProfile`, `lib/logistics/angolaDelivery.ts`, `app/actions/pharmacy.ts` | Planeado |
| V1-018 | Alertas de stock baixo | Cartão de risco, filtro “Stock baixo” e destaque por linha já implementados no inventário | `app/dashboard/pharmacy/InventoryManager.tsx` | **Concluído** |
| V1-019 | Sem importação/exportação de inventário | Importar CSV com validação; exportar inventário | novo `app/dashboard/pharmacy/InventoryImport.tsx`, `app/actions/pharmacy.ts` | Planeado |
| V1-020 | Sem expiração de reserva de stock | Encomenda não paga expira e repõe stock após prazo definido | novo `lib/jobs/orderExpiry.ts`, `lib/db.ts` | Planeado |

### 3.3 Encomendas e faturação

| ID | Lacuna | Critérios de aceitação | Pontos de implementação | Estado |
|---|---|---|---|---|
| V1-021 | Sem fatura/recibo descarregável | Utente abre recibo da encomenda; apenas o dono; impressão/PDF; dados de farmácia, itens, totais e pagamento | novo `app/orders/[orderId]/invoice/page.tsx`, `PrintButton.tsx`, `CustomerOrdersClient.tsx` | **Concluído** |
| V1-022 | Sem numeração fiscal | Série e número sequencial; dados fiscais da farmácia/CasaFarma | `DbOrder`, `lib/invoicing/*`, `app/orders/[orderId]/invoice/page.tsx` | Planeado |
| V1-023 | Sem reembolso operacional | Admin/farmácia inicia reembolso; estado e comprovativo | `app/actions/*`, `app/dashboard/admin/*`, `lib/payments/*` | Planeado |
| V1-024 | Sem disputa de encomenda | Utente abre disputa; admin responde e resolve | novo `app/orders/[orderId]/dispute/page.tsx`, `app/dashboard/admin/disputes` | Planeado |

### 3.4 Administração

| ID | Lacuna | Critérios de aceitação | Pontos de implementação | Estado |
|---|---|---|---|---|
| V1-025 | Sem gestão de utilizadores | Admin desativa/reativa contas e força reset de palavra-passe | novo `app/dashboard/admin/users`, `app/actions/admin.ts` | Planeado |
| V1-026 | Sem relatórios | Exportar farmácias, encomendas e receitas em CSV/PDF por período | novo `app/dashboard/admin/reports`, `app/actions/admin.ts` | Planeado |
| V1-027 | Sem configuração de taxas/comissões | Admin define taxa de entrega e comissão por farmácia | novo `lib/config/*`, `app/dashboard/admin/settings` | Planeado |
| V1-028 | Sem log de auditoria consultável | Ver V1-006 | `app/dashboard/admin/audit` | **Concluído** |

### 3.5 Experiência e suporte

| ID | Lacuna | Critérios de aceitação | Pontos de implementação | Estado |
|---|---|---|---|---|
| V1-029 | Sem pesquisa server-side | Pesquisa e paginação no servidor para catálogo grande | `app/marketplace/page.tsx`, novo `app/actions/catalog.ts` | Planeado |
| V1-030 | Sem página de ajuda/contacto | Formulário de contacto e FAQ; registo de pedido de suporte | novo `app/support/page.tsx`, `app/actions/support.ts` | Planeado |
| V1-031 | Sem acompanhamento de entrega | Estado do estafeta, tentativa de entrega e prova de entrega | `DbOrder`, `app/dashboard/pharmacy/OrdersManager.tsx` | Planeado |
| V1-032 | Sem fatura no painel admin | Admin consulta recibo da encomenda | `app/dashboard/admin/*`, `app/orders/[orderId]/invoice/page.tsx` | Planeado |

---

## 4. P2 — Depois da v1

| ID | Funcionalidade | Nota |
|---|---|---|
| V1-033 | Avaliações e classificações de farmácias/produtos | Requer moderação |
| V1-034 | Favoritos e “comprar novamente” | Aumenta retenção |
| V1-035 | Cupões e promoções | Requer motor de descontos |
| V1-036 | Chat utente/farmácia | Requer tempo real e moderação |
| V1-037 | Telemedicina | Parceiro clínico externo |
| V1-038 | Reembolso por seguro | Integração com seguradoras |
| V1-039 | Multilíngue | Português + inglês |
| V1-040 | PWA/offline | Cache e instalação |
| V1-041 | Recomendações | Dados históricos |
| V1-042 | Analytics avançado | Dashboard de negócio |

---

## 5. Definition of Done global

Um item só é `Concluído` quando:

- [ ] A regra de negócio está no servidor, não apenas na UI.
- [ ] A ação valida sessão, papel e propriedade do recurso.
- [ ] Os dados são persistidos na camada correta.
- [ ] Há tratamento de erro e mensagem em português de Angola.
- [ ] `revalidatePath` é chamado quando há mutação.
- [ ] A UI usa o design system (`components/ui`, tokens, `lucide-react`).
- [ ] Funciona a 320px, 768px e 1440px sem overflow horizontal.
- [ ] Campos têm label; ícones têm nome acessível; estado não depende só de cor.
- [ ] `npx tsc --noEmit`, `npm run lint` e `npm run build` passam.
- [ ] O caso está coberto pela suite QA ou por teste manual documentado.
- [ ] Não introduz credenciais, segredos ou dados pessoais em logs.

---

## 6. Sequência recomendada

### Marco A — Fundação de produção
V1-001, V1-005, V1-009, V1-004, V1-008, V1-010.

### Marco B — Transações reais
V1-002, V1-003, V1-020, V1-023, V1-021/022.

### Marco C — Confiança e operação
V1-015/016/017, V1-025/026, V1-007, V1-024/030.

### Marco D — Escala e retenção
V1-029, V1-011/012/013/014, V1-031, P2.

---

## 7. Primeiros incrementos desta iteração

| Incremento | Estado | Ficheiros |
|---|---|---|
| Backlog v1 | Concluído | `docs/V1_GAPS.md` |
| Recibo/fatura imprimível do utente | Concluído | `app/orders/[orderId]/invoice/page.tsx`, `app/orders/[orderId]/invoice/PrintButton.tsx`, `components/orders/CustomerOrdersClient.tsx` |
| Página pública da farmácia | Concluído | `app/pharmacies/[pharmacyId]/page.tsx`, `app/pharmacies/layout.tsx`, `app/marketplace/[productId]/ProductDetailClient.tsx`, `components/marketplace/ProductCard.tsx` |
| Perfil do utente com reemissão de sessão | Concluído | `app/dashboard/customer/profile/page.tsx`, `app/dashboard/customer/profile/ProfileForm.tsx`, `app/actions/profile.ts`, `lib/db.ts` |
| Histórico de receitas do utente | Concluído | `app/dashboard/customer/prescriptions/page.tsx`, `app/dashboard/customer/page.tsx` |
| Páginas legais e consentimento no registo | Concluído | `app/legal/*`, `lib/legal.ts`, `app/actions/auth.ts`, `app/auth/register/*`, `prisma/schema.prisma` |
| Livro de endereços do utente | Concluído | `app/dashboard/customer/addresses/*`, `app/actions/profile.ts`, `app/cart/*`, `lib/db.ts` |
| Preferências de notificação (SMS/WhatsApp) | Concluído | `app/dashboard/customer/profile/NotificationPreferencesForm.tsx`, `app/actions/profile.ts`, `lib/notifications/orderNotifications.ts` |
| Dados mock e zonas logísticas na BD | Concluído | `prisma/schema.prisma` (`DeliveryZone`), `lib/db/demoData.ts`, `lib/db/seed.ts`, `lib/auth/demoCredentials.ts`, `app/testing/*`, `app/actions/testing.ts` |
| Revisão de design do painel do utente | Concluído | `app/dashboard/customer/page.tsx`, `app/globals.css` |

### Critérios de aceitação do recibo

- [x] Só o utente dono da encomenda acede ao recibo.
- [x] Encomenda de outro utente devolve `notFound()`.
- [x] Mostra número, data, cliente, farmácia, itens, subtotal, entrega, total e pagamento.
- [x] Mostra estado de reembolso, se existir.
- [x] Botão “Imprimir / Guardar PDF”.
- [x] Navbar e rodapé escondidos na impressão.
- [x] Layout responsivo e sem emojis.

### Critérios de aceitação da página da farmácia

- [x] Só farmácias `APPROVED` são visíveis.
- [x] Farmácia inexistente ou não aprovada devolve `notFound()`.
- [x] Mostra licenças, RT/OFA, morada, contactos e estado.
- [x] Lista apenas produtos ativos.
- [x] Link a partir do detalhe do produto e do cartão do produto.
- [x] Metadados dinâmicos.
- [x] Layout responsivo e sem emojis.

### Critérios de aceitação do perfil do utente

- [x] Só o próprio utente `CUSTOMER` acede e altera os seus dados.
- [x] Nome, telefone e NIF validados no servidor.
- [x] E-mail apresentado como imutável, com explicação.
- [x] Sessão reemitida para refletir o novo nome na navbar e no painel.
- [x] `revalidatePath` em painel, perfil, encomendas, catálogo e carrinho.
- [x] Layout responsivo e sem emojis.

### Critérios de aceitação do histórico de receitas

- [x] Só o utente `CUSTOMER` autenticado acede.
- [x] Lista apenas receitas ligadas às encomendas do próprio utente.
- [x] Mostra estado `PENDING_VALIDATION`, `APPROVED` ou `REJECTED`.
- [x] Mostra motivo de rejeição e data/validador quando aprovada.
- [x] Pré-visualização de imagem ou PDF dentro de `<details>` acessível.
- [x] Estado vazio com ligação ao catálogo.
- [x] Layout responsivo e sem emojis.

### Critérios de aceitação das páginas legais e consentimento

- [x] Termos, Privacidade e Cookies publicados em `/legal/*`, com versão e data.
- [x] Rodapé do site, marketplace e autenticação liga aos três documentos.
- [x] Registo de utente e de farmácia exige aceitação explícita.
- [x] O servidor recusa registos sem aceitação, mesmo contornando o HTML.
- [x] Conta guarda `termsAcceptedAt` e `termsVersion`; seed preenche dados antigos.
- [x] Política de Privacidade descreve dados de saúde, retenção, partilha e direitos.
- [x] Política de Cookies lista o cookie de sessão e o `localStorage` do carrinho.
- [x] Layout responsivo, acessível e sem emojis.

### Critérios de aceitação da revisão do painel do utente

- [x] Link “Ver todas” com alvo de toque mínimo de 44×44 px.
- [x] Texto “Em preparação” com contraste ≥ 4.5:1 (5.87:1).
- [x] Ícones da navegação com tamanho e espessura uniformes (16 px / 1.75).
- [x] Ícone de “Meus pedidos” trocado por lista (`ClipboardList`), mais reconhecível.
- [x] Cartões de resumo passam a 2 colunas em tablet e 3 em desktop, sem sobreposição.
- [x] Feedback de hover nos cartões de encomenda.
- [x] Lighthouse de acessibilidade, boas práticas e SEO a 100.

---

## 8. Riscos e decisões pendentes

| Risco / decisão | Impacto | Próximo passo |
|---|---|---|
| Escolha do fornecedor de pagamentos (EMIS/MCX) | Bloqueia V1-002 | Definir contrato e sandbox |
| Escolha do fornecedor SMS/WhatsApp | Bloqueia V1-003 | Definir Unitel/Infobip/Twilio |
| Escolha do storage (S3/R2/GCS) | Bloqueia V1-004 | Definir bucket, região e retenção |
| Migração para PostgreSQL | Resolvido em V1-001 | Schema alinhado, migração inicial aplicada e camada Prisma ativa |
| Política de retenção de receitas | Prazos publicados na Política de Privacidade em V1-007 | Validar com MINSA/jurídico e ajustar se necessário |
| Ambiente de QA em produção | Risco de abuso | Manter apenas ADMIN + auditoria |

### Limitações conhecidas registadas nesta iteração

| Limitação | Impacto | Mitigação atual |
|---|---|---|
| `notFound()` em rotas dinâmicas com Partial Prerendering responde `200` com o corpo da página 404 | Sinalização HTTP incorreta para SEO e integrações | O HTML inclui `noindex`; avaliar validação de existência no `proxy.ts` ou em Route Handlers antes da renderização |
| Receitas guardadas como Data URL | Sem retenção, antivírus ou URLs assinadas | Depende de V1-004 (object storage) |
| E-mail do utente imutável no perfil | Utente não consegue trocar o endereço de acesso | Requer verificação de e-mail (V1-005) |
