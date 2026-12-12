# CasaFarma — Requisitos, Arquitetura e Padrões de Desenvolvimento

**Versão:** 1.0  
**Data:** 7 de dezembro de 2026  
**Âmbito:** aplicação web CasaFarma Angola (marketplace regulado de medicamentos)  
**Idioma do produto:** português de Angola (`pt-AO`)  
**Moeda:** Kwanza (AOA / Kz)

---

## 1. Visão geral

A CasaFarma é uma plataforma digital que liga utentes angolanos a farmácias e distribuidores licenciados pelo Ministério da Saúde (MINSA/ARMED) e com responsável técnico inscrito na Ordem dos Farmacêuticos de Angola (OFA).

O produto cobre quatro grandes capacidades:

1. **Marketplace regulado** — catálogo pesquisável apenas com produtos ativos de farmácias aprovadas.
2. **Checkout angolano** — entrega ao domicílio ou levantamento em balcão, taxas por província/município, pagamento por Multicaixa, EMIS, numerário ou TPA.
3. **Ciclo de dispensa** — receita médica obrigatória para MSRM, validação pelo farmacêutico responsável técnico, gestão de stock e rastreio da encomenda.
4. **Auditoria e QA** — painel do administrador para homologar farmácias e inspecionar encomendas, mais um centro de testes restrito a administradores.

### 1.1 Objetivos do sistema

| ID | Objetivo | Onde está refletido |
|---|---|---|
| OBJ-01 | Garantir que só farmácias homologadas vendem no catálogo | `lib/db.ts` → `product.listActiveWithPharmacy`, `proxy.ts` |
| OBJ-02 | Impedir venda de MSRM sem receita válida | `app/actions/customer.ts`, `app/cart/page.tsx`, `app/actions/pharmacy.ts` |
| OBJ-03 | Oferecer checkout adaptado a Angola | `lib/logistics/angolaDelivery.ts`, `lib/payments/angolaPayments.ts` |
| OBJ-04 | Dar rastreabilidade regulatória a cada encomenda | `lib/db.ts` → `order.updateStatus`, `trackingHistory` |
| OBJ-05 | Separar rigorosamente os três perfis | `proxy.ts`, `lib/auth/constants.ts`, dashboards por perfil |
| OBJ-06 | Manter uma UI consistente, acessível e mobile-first | `app/globals.css`, `components/ui/*` |

### 1.2 Atores e permissões

| Ator | Papel técnico | Pode | Não pode | Entrada principal |
|---|---|---|---|---|
| Utente / cliente | `CUSTOMER` | Ver catálogo, comprar, enviar receita, acompanhar e cancelar encomendas, simular pagamento Multicaixa | Aceder a dashboards de farmácia, admin ou QA | `/marketplace`, `/dashboard/customer`, `/orders` |
| Farmácia / distribuidor | `PHARMACY_OWNER` | Registar-se, gerir inventário e encomendas após aprovação, validar receitas | Operar antes da homologação; ver pedidos de outra farmácia | `/dashboard/pharmacy` |
| Administrador / auditor | `ADMIN` | Homologar, rejeitar e suspender farmácias; consultar todas as encomendas; usar o QA | Comprar como utente; usar rotas exclusivas de cliente | `/dashboard/admin`, `/testing` |
| Visitante | sem sessão | Landing page, catálogo, detalhe de produto, login e registos | Checkout, encomendas, dashboards, QA | `/`, `/marketplace`, `/auth/*` |

**Fonte única dos papéis:** `lib/auth/constants.ts` → `ROLES`, `UserRole`, `VERIFICATION_STATUS`.

---

## 2. Requisitos funcionais

Convenção de identificação: `RF-<MÓDULO>-<NÚMERO>`. Cada linha indica o ficheiro e o símbolo responsável pela implementação.

### 2.1 Autenticação, registo e sessão (`RF-AUT`)

| ID | Requisito | Implementação principal | Detalhe verificável |
|---|---|---|---|
| RF-AUT-01 | Portal de login único com separadores Utente / Farmácia / Auditor | `app/auth/login/page.tsx` → `LoginPage`, `LoginForm`, `roleTabs` | `role="tablist"` e três painéis de formulário; cada separador chama a ação correspondente |
| RF-AUT-02 | Login de utente por e-mail **ou** telefone angolano | `app/actions/auth.ts` → `loginCustomerAction`; `lib/db.ts` → `user.findByEmailOrPhone` | Normaliza `+244`, `244`, `00244` e os 9 dígitos nacionais antes de comparar |
| RF-AUT-03 | Login de farmácia por e-mail institucional | `app/actions/auth.ts` → `loginPharmacyAction` | Verifica papel `PHARMACY_OWNER`, conta ativa e estado de verificação |
| RF-AUT-04 | Login de administrador apenas para e-mails autorizados | `app/actions/auth.ts` → `loginAdminAction`; `lib/auth/constants.ts` → `DEFAULT_AUTHORIZED_ADMINS` | Lista de admins autorizados e verificação de papel `ADMIN` |
| RF-AUT-05 | Registo de utente | `app/auth/register/page.tsx`; `app/actions/auth.ts` → `registerCustomerAction` | Campos: nome completo, e-mail, telefone, NIF opcional, palavra-passe, aceitação obrigatória dos Termos/Privacidade |
| RF-AUT-06 | Registo de farmácia com documentação regulatória | `app/auth/register-pharmacy/page.tsx`; `app/actions/auth.ts` → `registerPharmacyAction`; `lib/auth/validators.ts` → `validatePharmacyRegistration` | Nome comercial, denominação social, NIF, alvará, licença MINSA, RT, carteira OFA, endereço completo e aceitação dos documentos legais |
| RF-AUT-07 | Política de palavra-passe forte | `lib/auth/validators.ts` → `validatePasswordStrength` | Mínimo 8 caracteres, maiúscula, minúscula e dígito |
| RF-AUT-08 | Normalização e validação de telefone angolano | `lib/auth/validators.ts` → `normalizeAngolaPhone` | Aceita `9XXXXXXXX`, `+2449XXXXXXXX`, `2449XXXXXXXX` e `002449XXXXXXXX`; devolve `+244…` |
| RF-AUT-09 | Validação de NIF angolano | `lib/auth/validators.ts` → `validateAngolaNIF` | Exige exatamente 10 dígitos numéricos |
| RF-AUT-10 | Sessão persistente de 7 dias em cookie HTTP-Only | `lib/auth/session.ts` → `createSession`; `lib/auth/constants.ts` → `COOKIE_SESSION_NAME` | `httpOnly: true`, `secure` em produção, `sameSite: 'lax'`, `path: '/'`, `maxAge` de 7 dias |
| RF-AUT-11 | Token de sessão assinado e verificável | `lib/auth/crypto.ts` → `signSessionToken`, `verifySessionToken` | Formato JWT HS256, assinatura HMAC-SHA256 e verificação de expiração |
| RF-AUT-12 | Logout | `app/actions/auth.ts` → `logoutAction`; `lib/auth/session.ts` → `destroySession` | Apaga o cookie e redireciona para `/auth/login` |
| RF-AUT-13 | Redirecionamento pós-login sem open redirect | `app/auth/login/page.tsx` → `safeRedirect` | Só aceita caminhos do mesmo `origin`; rejeita URLs externas |
| RF-AUT-14 | Contas inativas não autenticam | `app/actions/auth.ts` → `loginCustomerAction`, `loginPharmacyAction`, `loginAdminAction` | Verificação de `isActive` antes de criar sessão |
| RF-AUT-15 | Registo de farmácia entra em estado `PENDING` e é enviado para aviso | `app/actions/auth.ts` → `registerPharmacyAction` | Cria perfil com `statusVerificacao: 'PENDING'` e redireciona para `/dashboard/pharmacy/pending-approval` |

### 2.2 Controlo de acesso e proteção de rotas (`RF-RBAC`)

| ID | Requisito | Implementação principal | Detalhe verificável |
|---|---|---|---|
| RF-RBAC-01 | Proteção de todas as rotas privadas antes da renderização | `proxy.ts` → `proxy`, `config.matcher` | Matcher cobre `/dashboard/:path*`, `/auth/:path*`, `/testing/:path*`, `/orders/:path*`, `/orders` e `/cart/success` |
| RF-RBAC-02 | Dashboard de admin exclusivo de `ADMIN` | `proxy.ts`; `app/dashboard/admin/page.tsx` | Proxy redireciona não-admins; a página volta a validar a sessão no servidor |
| RF-RBAC-03 | Dashboard de farmácia exclusivo de `PHARMACY_OWNER`/`ADMIN` | `proxy.ts`; `app/dashboard/pharmacy/page.tsx` | Utente é enviado para `/dashboard/customer` |
| RF-RBAC-04 | Farmácia não aprovada só pode ver a página de aviso | `proxy.ts`; `app/dashboard/pharmacy/pending-approval/page.tsx` | Estado vivo lido da BD com `getLivePharmacyStatus`, não apenas do token |
| RF-RBAC-05 | Farmácia aprovada não regressa à página de pendente | `proxy.ts` | Redireciona para `/dashboard/pharmacy` |
| RF-RBAC-06 | Centro de QA restrito a administrador autenticado em todos os ambientes | `proxy.ts`; `app/testing/page.tsx`; `app/actions/testing.ts` → `assertQaAccess` | Três camadas: proxy, gate de página e verificação em cada server action |
| RF-RBAC-07 | `/orders` e `/cart/success` exigem sessão de `CUSTOMER` | `proxy.ts`; `app/orders/page.tsx`; `app/cart/success/page.tsx` | Devolve `307` real para o login quando não há sessão |
| RF-RBAC-08 | Utilizador autenticado não vê login/registo | `proxy.ts` | Redireciona cada papel para o seu portal |
| RF-RBAC-09 | Cada ação de servidor valida a sessão e a propriedade do recurso | `app/actions/customer.ts`, `app/actions/pharmacy.ts`, `app/actions/auth.ts` | Padrão anti-IDOR descrito na secção 7.4 |
| RF-RBAC-10 | Sessão de farmácia revalida o estado regulatório em ações críticas | `app/actions/pharmacy.ts` → `getAuthenticatedApprovedPharmacy` | Exige `statusVerificacao === 'APPROVED'` em cada operação de inventário/pedido |

### 2.3 Catálogo e pesquisa (`RF-CAT`)

| ID | Requisito | Implementação principal | Detalhe verificável |
|---|---|---|---|
| RF-CAT-01 | Mostrar apenas produtos ativos de farmácias aprovadas | `lib/db.ts` → `product.listActiveWithPharmacy`, `findByIdWithPharmacy`; `app/marketplace/page.tsx` | O filtro ocorre na camada de dados, não na UI |
| RF-CAT-02 | Pesquisa por nome comercial, princípio ativo (DCI), categoria ou farmácia | `components/marketplace/MarketplaceClient.tsx` → `filteredProducts` | Correspondência parcial, sem distinção de maiúsculas |
| RF-CAT-03 | Sugestões rápidas de pesquisa | `components/marketplace/MarketplaceClient.tsx` | “Pesquisas frequentes” preenchem o termo e disparam a filtragem |
| RF-CAT-04 | Filtro por município | `MarketplaceClient.tsx` → `selectedMunicipality`, `municipalities` | Lista derivada dos produtos carregados |
| RF-CAT-05 | Filtro por forma farmacêutica/apresentação | `MarketplaceClient.tsx` → `selectedPresentation`, `presentations` | Lista derivada do catálogo |
| RF-CAT-06 | Filtro por controlo sanitário (OTC / receita) | `MarketplaceClient.tsx` → `prescriptionFilter` | Opções `ALL`, `NO`, `YES` |
| RF-CAT-07 | Filtro por faixa de preço em AOA | `MarketplaceClient.tsx` → `minPrice`, `maxPrice` | Campos numéricos; valores inválidos são ignorados |
| RF-CAT-08 | Ordenação por relevância, preço crescente ou decrescente | `MarketplaceClient.tsx` → `sortBy` | Select “Relevância / Preço: menor primeiro / Preço: maior primeiro” |
| RF-CAT-09 | Limpar todos os filtros | `MarketplaceClient.tsx` → `handleClearFilters` | Repõe pesquisa, município, apresentação, controlo, preços e ordenação |
| RF-CAT-10 | Filtros em gaveta no mobile | `MarketplaceClient.tsx` → `isMobileFilterOpen` | Botão “Filtros” abre painel; sidebar fixa de 280px a partir de `lg` |
| RF-CAT-11 | Estado vazio explicativo | `MarketplaceClient.tsx` → bloco “Nenhum medicamento encontrado” | Inclui ação “Limpar filtros” |
| RF-CAT-12 | Garantia sanitária visível no catálogo | `MarketplaceClient.tsx` → `Alert` “Garantia sanitária” | Texto sobre alvará e licença verificados |
| RF-CAT-13 | Grelha uniforme e sem transbordo | `MarketplaceClient.tsx` e `app/marketplace/page.tsx` | 1 coluna até 480px, 2 colunas até `xl`, 3 colunas em ecrãs grandes; cartões com rodapé fixo |

### 2.4 Detalhe do produto (`RF-PRO`)

| ID | Requisito | Implementação principal | Detalhe verificável |
|---|---|---|---|
| RF-PRO-01 | Página de detalhe apenas para produto ativo de farmácia aprovada | `app/marketplace/[productId]/page.tsx`; `db.product.findByIdWithPharmacy` | Produto inválido chama `notFound()` |
| RF-PRO-02 | Metadados dinâmicos por produto | `app/marketplace/[productId]/page.tsx` → `generateMetadata` | Título e descrição com nome, dosagem, DCI e farmácia |
| RF-PRO-03 | Mostrar selo de farmácia verificada | `components/ui/VerificationBadge.tsx` | Variantes `compact` e `full` com alvará, licença MINSA, RT/OFA e data de verificação |
| RF-PRO-04 | Alertar para receita obrigatória ou venda livre | `app/marketplace/[productId]/ProductDetailClient.tsx` | `Alert` MSRM com referência ARMED/MINSA ou texto “Medicamento de venda livre (OTC)” |
| RF-PRO-05 | Escolher quantidade e impedir compra sem stock | `ProductDetailClient.tsx` → `quantity`, `isOutOfStock` | Botões +/− e botão desativado quando `stock <= 0` |
| RF-PRO-06 | Adicionar ao carrinho com feedback visual | `ProductDetailClient.tsx` → `handleAddToCart`, `added` | Estado “Adicionado” temporário |
| RF-PRO-07 | Produtos relacionados da mesma farmácia | `app/marketplace/[productId]/page.tsx` → `relatedProducts` | Até 4 produtos, excluindo o atual |
| RF-PRO-08 | Informação farmacêutica completa | `ProductDetailClient.tsx` | Nome, DCI, dosagem, apresentação, descrição, categoria, preço, stock e farmácia |
| RF-PRO-09 | Breadcrumb de navegação | `ProductDetailClient.tsx` | `nav aria-label="Trilho de navegação"` |

### 2.5 Carrinho (`RF-CAR`)

| ID | Requisito | Implementação principal | Detalhe verificável |
|---|---|---|---|
| RF-CAR-01 | Carrinho persistente no browser | `lib/cart/CartContext.tsx` → `CartProvider`, `CART_STORAGE_KEY` | Hidrata e persiste em `localStorage` (`casafarma_cart_v1`) |
| RF-CAR-02 | Adicionar item ou incrementar quantidade | `CartContext.tsx` → `addItem` | Se o `productId` já existe, soma a quantidade |
| RF-CAR-03 | Remover item | `CartContext.tsx` → `removeItem` | Filtra pelo `productId` |
| RF-CAR-04 | Atualizar quantidade | `CartContext.tsx` → `updateQuantity` | Quantidade `<= 0` remove o item |
| RF-CAR-05 | Esvaziar carrinho | `CartContext.tsx` → `clearCart` | Usado após checkout com sucesso |
| RF-CAR-06 | Totais derivados | `CartContext.tsx` → `totalItems`, `subtotal` | `subtotal = Σ preço × quantidade` |
| RF-CAR-07 | Sinalizar itens com receita | `CartContext.tsx` → `hasPrescriptionItem`, `prescriptionItemCount` | Usado para bloquear checkout e pedir upload |
| RF-CAR-08 | Página de carrinho com lista, quantidades e remoção | `app/cart/page.tsx` | Controlos acessíveis com `aria-label` por item |
| RF-CAR-09 | Estado vazio do carrinho | `app/cart/page.tsx` | Ação para voltar ao catálogo |
| RF-CAR-10 | Taxa de entrega por farmácia distinta | `app/cart/page.tsx` → `uniquePharmaciesCount`, `deliveryFee` | `deliveryFee = taxa × número de farmácias únicas` |
| RF-CAR-11 | Total do checkout | `app/cart/page.tsx` → `totalAmount` | `subtotal + deliveryFee` |

### 2.6 Checkout e criação de encomenda (`RF-CHE`)

| ID | Requisito | Implementação principal | Detalhe verificável |
|---|---|---|---|
| RF-CHE-01 | Checkout exige sessão `CUSTOMER` | `app/actions/customer.ts` → `placeOrderAction` | Sem sessão devolve erro pedindo login de utente |
| RF-CHE-02 | Escolher entrega ao domicílio ou levantamento | `app/cart/page.tsx` → `deliveryType`; `placeOrderAction` | `HOME_DELIVERY` ou `STORE_PICKUP` |
| RF-CHE-03 | Validar morada de entrega | `placeOrderAction` | Município, rua e telefone obrigatórios para domicílio |
| RF-CHE-04 | Validar telefone de contacto e telefone Multicaixa | `placeOrderAction`; `normalizeAngolaPhone` | Números normalizados para `+244…` |
| RF-CHE-05 | Lista fechada de métodos de pagamento | `placeOrderAction` → `ALLOWED_PAYMENT_METHODS` | `MULTICAIXA_EXPRESS`, `MULTICAIXA_REFERENCE`, `CASH_ON_DELIVERY`, `POS_ON_DELIVERY` |
| RF-CHE-06 | Preço do carrinho tem de coincidir com a BD | `placeOrderAction` | Anti-fraude: rejeita encomenda se o preço foi adulterado |
| RF-CHE-07 | Stock agregado por produto | `placeOrderAction` → `requestedQuantityByProduct` | Linhas duplicadas não contornam o stock disponível |
| RF-CHE-08 | Reserva atómica de stock | `lib/db.ts` → `product.decrementStock` | Verificação e escrita sem `await` intermédio |
| RF-CHE-09 | Agrupar itens por farmácia detentora real | `placeOrderAction` → `orderItemsByPharmacy` | A farmácia vem do produto na BD, nunca do cliente |
| RF-CHE-10 | Reverter stock se a criação falhar | `placeOrderAction` → `releaseReservedStock` | Reposição de todas as reservas em caso de erro |
| RF-CHE-11 | Receita obrigatória quando existe MSRM | `placeOrderAction` | Erro se `hasAnyPrescriptionItem` e não houver ficheiro |
| RF-CHE-12 | Validar formato e tamanho da receita no servidor | `placeOrderAction` | PDF, JPEG, PNG ou WebP; máximo 5 MB |
| RF-CHE-13 | Guardar a receita como Data URL | `placeOrderAction` → `prescriptionUrl` | A farmácia vê exatamente o documento enviado |
| RF-CHE-14 | Número de encomenda único | `placeOrderAction`; `db.order.existsByOrderNumber` | Formato `CF-AO-<ano>-<5 dígitos>`; repete se colidir |
| RF-CHE-15 | Gerar dados de pagamento angolanos | `placeOrderAction`; `lib/payments/angolaPayments.ts` → `generateAngolaPaymentDetails` | Referência EMIS, telefone MCX, troco ou nota de TPA |
| RF-CHE-16 | Criar uma encomenda por farmácia | `placeOrderAction` | Devolve `orderIds` e `orderNumber` para a confirmação |
| RF-CHE-17 | Redirecionar para a confirmação | `app/cart/page.tsx` | `router.push('/cart/success?orderIds=…')` |
| RF-CHE-18 | Limpar carrinho após sucesso | `app/cart/page.tsx` | `clearCart()` antes da navegação |
| RF-CHE-19 | Notificar criação da encomenda | `lib/db.ts` → `order.create`; `lib/notifications/orderNotifications.ts` | Regista SMS e WhatsApp no log da encomenda |

### 2.7 Pagamentos (`RF-PAG`)

| ID | Requisito | Implementação principal | Detalhe verificável |
|---|---|---|---|
| RF-PAG-01 | Suportar Multicaixa Express | `lib/payments/angolaPayments.ts` | Método `MULTICAIXA_EXPRESS`; estado `PENDING_USER_CONFIRMATION`; referência e validade de 24h |
| RF-PAG-02 | Suportar referência EMIS/ATM | `lib/payments/angolaPayments.ts` | Entidade `00123` e referência de 9 dígitos no formato `XXX XXX XXX` |
| RF-PAG-03 | Suportar pagamento em numerário com troco | `lib/payments/angolaPayments.ts` | `needsChangeFor`, `changeAmount` e nota de entrega |
| RF-PAG-04 | Suportar TPA móvel na entrega | `lib/payments/angolaPayments.ts` | Método `POS_ON_DELIVERY` com nota para o estafeta |
| RF-PAG-05 | Suportar transferência bancária | `lib/payments/angolaPayments.ts` | Método `BANK_TRANSFER` com IBAN e titular |
| RF-PAG-06 | Confirmação simulada de pagamento apenas para Multicaixa | `app/actions/customer.ts` → `simulateCustomerPaymentAction` | Rejeita encomendas canceladas/concluídas, já pagas ou pagas na entrega |
| RF-PAG-07 | Estado de pagamento visível ao utente | `components/orders/CustomerOrdersClient.tsx` | Painel por método, confirmação, reembolso e notas |
| RF-PAG-08 | Reembolso automático em cancelamento de encomenda paga | `lib/db.ts` → `order.updateStatus` | `refundedAt` e `refundNote` preenchidos uma única vez |
| RF-PAG-09 | Reembolso visível na confirmação e nos pedidos | `app/cart/success/page.tsx`; `CustomerOrdersClient.tsx` | Badge/estado “Reembolsado” e nota com data |

### 2.8 Logística e taxas de entrega (`RF-LOG`)

| ID | Requisito | Implementação principal | Detalhe verificável |
|---|---|---|---|
| RF-LOG-01 | Zonas de Luanda com taxas próprias | tabela `delivery_zones`; seed `lib/db/demoData.ts`; `db.deliveryZone.listActive()` | Centro 1 000 Kz, Talatona 1 500 Kz, Belas 2 000 Kz, Viana 2 500 Kz, Cacuaco/Cazenga 2 200 Kz |
| RF-LOG-02 | Cálculo por província/município | `angolaDelivery.ts` → `calculateDeliveryFee` | Procura município ou distrito dentro das zonas de Luanda |
| RF-LOG-03 | Fallback para Luanda sem zona correspondente | `calculateDeliveryFee` | Taxa padrão de 1 500 Kz, prazo de 1 a 2 horas |
| RF-LOG-04 | Taxa para as restantes províncias | `calculateDeliveryFee` | 3 500 Kz, prazo de 24 a 48 horas úteis |
| RF-LOG-05 | Levantamento em balcão gratuito | `calculateDeliveryFee` | `STORE_PICKUP` devolve taxa 0, “Grátis (0,00 Kz)” |
| RF-LOG-06 | Município vazio não coincide com todas as zonas | `calculateDeliveryFee` | Guarda explícita `cleanMunicipality` antes do `includes` |
| RF-LOG-07 | Taxa formatada em Kwanzas | `angolaDelivery.ts`; `lib/utils/format.ts` → `formatKz` | Evita formatação manual duplicada |
| RF-LOG-08 | Prazo e descrição visíveis no checkout | `app/cart/page.tsx` | `Alert` com `estimatedTime`, `zoneDescription` e `formattedFee` |

### 2.9 Receita médica e MSRM (`RF-RX`)

| ID | Requisito | Implementação principal | Detalhe verificável |
|---|---|---|---|
| RF-RX-01 | Upload de receita no checkout | `app/cart/page.tsx` → `prescriptionFile`, `prescriptionPreview` | Aceita câmara/fotografia ou PDF |
| RF-RX-02 | Pré-visualização da receita | `app/cart/page.tsx` | Imagem ou indicação de PDF |
| RF-RX-03 | Bloqueio do checkout sem receita quando há MSRM | `app/cart/page.tsx`; `placeOrderAction` | Validação no cliente e no servidor |
| RF-RX-04 | Validação de MIME e tamanho | `placeOrderAction` | Lista fechada de tipos e limite de 5 MB |
| RF-RX-05 | Armazenamento real do documento | `placeOrderAction` → `prescriptionUrl` | Data URL do ficheiro, não um caminho fictício |
| RF-RX-06 | Receita visível para a farmácia | `app/dashboard/pharmacy/OrdersManager.tsx` | `iframe` para PDF e ligação de download |
| RF-RX-07 | Validação clínica pelo RT | `app/actions/pharmacy.ts` → `validateOrderPrescriptionAction`; `db.order.validatePrescription` | Regista validador, data e decisão |
| RF-RX-08 | Aprovação avança para preparação | `lib/db.ts` → `order.validatePrescription` | `PENDING` → `PREPARING` |
| RF-RX-09 | Rejeição cancela, repõe stock e regista reembolso | `order.validatePrescription`; `order.updateStatus` | Motivo registado e notificação disparada |
| RF-RX-10 | Não preparar MSRM antes da validação | `app/actions/pharmacy.ts` → `updateOrderStatusAction` | `PREPARING` exige `prescriptionStatus === 'APPROVED'` |
| RF-RX-11 | Histórico de validação da receita | `db.order.validatePrescription` → `trackingHistory` | Entrada “Receita Médica Validada (OFA)” |

### 2.10 Acompanhamento de encomendas pelo utente (`RF-ORD`)

| ID | Requisito | Implementação principal | Detalhe verificável |
|---|---|---|---|
| RF-ORD-01 | Página “Meus pedidos” autenticada | `app/orders/page.tsx`; `proxy.ts` | Carrega apenas encomendas do `session.userId` |
| RF-ORD-02 | Filtros por estado | `components/orders/CustomerOrdersClient.tsx` → `filter` | `ALL`, `ACTIVE`, `COMPLETED`, `CANCELLED` |
| RF-ORD-03 | Lista com número, farmácia, total, estado e data | `CustomerOrdersClient.tsx` | Badge de estado e valores em Kz |
| RF-ORD-04 | Detalhe da encomenda selecionada | `CustomerOrdersClient.tsx` → `selectedOrder` | Itens, morada, entrega, pagamento e totais |
| RF-ORD-05 | Stepper de progresso | `CustomerOrdersClient.tsx` → `renderProgressStepper` | `PENDING` → `PREPARING` → `READY_FOR_DELIVERY` → `COMPLETED`; estado cancelado distinto |
| RF-ORD-06 | Histórico de rastreio | `CustomerOrdersClient.tsx` | Lista `trackingHistory` com data e descrição |
| RF-ORD-07 | Painel de pagamento por método | `CustomerOrdersClient.tsx` | Multicaixa Express, referência, numerário, TPA; mostra entidade/referência/troco |
| RF-ORD-08 | Confirmar pagamento Multicaixa simulado | `CustomerOrdersClient.tsx` → `handleSimulatePayment`; `simulateCustomerPaymentAction` | Só em encomendas ativas, não pagas e de método Multicaixa |
| RF-ORD-09 | Cancelar encomenda com motivo | `CustomerOrdersClient.tsx` → `handleCancelOrder`; `cancelCustomerOrderAction` | Motivo obrigatório; só `PENDING`/`PREPARING` |
| RF-ORD-10 | Não cancelar encomenda em rota ou entregue | `cancelCustomerOrderAction` | Rejeita `READY_FOR_DELIVERY` e `COMPLETED` |
| RF-ORD-11 | Anti-IDOR no cancelamento | `cancelCustomerOrderAction` | Compara `order.customerId` com `session.userId` |
| RF-ORD-12 | Reembolso e reposição de stock visíveis | `CustomerOrdersClient.tsx`; `db.order.cancelOrder` | Estado “Reembolsado” e nota de reembolso |

### 2.11 Painel do utente (`RF-DCUS`)

| ID | Requisito | Implementação principal | Detalhe verificável |
|---|---|---|---|
| RF-DCUS-01 | Resumo de pedidos em curso e entregues | `app/dashboard/customer/page.tsx` | Contadores derivados de `db.order.listByCustomer` |
| RF-DCUS-02 | Lista de encomendas recentes | `app/dashboard/customer/page.tsx` | Até 5 encomendas com estado, total e ligação ao detalhe |
| RF-DCUS-03 | Atalhos para catálogo e pedidos | `app/dashboard/customer/page.tsx` | Botões “Explorar catálogo” e “Ver todos” |
| RF-DCUS-04 | Estado vazio com ação | `app/dashboard/customer/page.tsx` | Convite para explorar o marketplace |
| RF-DCUS-05 | Navegação e logout na área do utente | `app/dashboard/customer/page.tsx`; `logoutAction` | Logotipo aponta para `/dashboard/customer` |

### 2.12 Inventário da farmácia (`RF-INV`)

| ID | Requisito | Implementação principal | Detalhe verificável |
|---|---|---|---|
| RF-INV-01 | Aba de gestão de inventário | `app/dashboard/pharmacy/PharmacyDashboardClient.tsx` → `TABS` | Separadores “Gestão de inventário” e “Encomendas recebidas” |
| RF-INV-02 | Criar medicamento | `InventoryManager.tsx`; `app/actions/pharmacy.ts` → `createProductAction` | Campos: nome, DCI, dosagem, apresentação, preço, stock, categoria, descrição, receita |
| RF-INV-03 | Editar medicamento | `InventoryManager.tsx`; `updateProductAction` | Valida propriedade `product.pharmacyId === profile.id` |
| RF-INV-04 | Eliminar medicamento | `InventoryManager.tsx`; `deleteProductAction` | Confirmação antes de eliminar |
| RF-INV-05 | Validar preço positivo | `createProductAction`, `updateProductAction` | Preço numérico finito e `> 0`, arredondado a 2 casas |
| RF-INV-06 | Validar stock inteiro não negativo | `createProductAction`, `updateProductAction` | `Number.isInteger(stock) && stock >= 0` |
| RF-INV-07 | Pesquisar inventário | `InventoryManager.tsx` | Nome comercial, DCI, categoria |
| RF-INV-08 | Paginação do inventário | `InventoryManager.tsx` → `currentPage` | Navegação por páginas |
| RF-INV-09 | Alertas de stock baixo/esgotado | `InventoryManager.tsx` | Badges de estado e destaque de stock |
| RF-INV-10 | Modal de criação/edição com validação | `ProductFormModal.tsx` | Formulário controlado, opção “Exige receita médica” |
| RF-INV-11 | Isolamento por farmácia | `db.product.listByPharmacy`; ações de servidor | Cada farmácia só vê e altera os seus produtos |

### 2.13 Encomendas e receitas na farmácia (`RF-FORD`)

| ID | Requisito | Implementação principal | Detalhe verificável |
|---|---|---|---|
| RF-FORD-01 | Lista de encomendas recebidas | `app/dashboard/pharmacy/OrdersManager.tsx` | Apenas encomendas da farmácia autenticada |
| RF-FORD-02 | Filtro por estado | `OrdersManager.tsx` → `StatusFilter` | Todos, pendentes, preparação, prontas, concluídas, canceladas |
| RF-FORD-03 | Pesquisa por número/cliente | `OrdersManager.tsx` | Filtro textual na lista |
| RF-FORD-04 | Detalhe da encomenda | `OrdersManager.tsx` | Itens, morada, pagamento, receita, histórico |
| RF-FORD-05 | Transições de estado permitidas | `app/actions/pharmacy.ts` → `updateOrderStatusAction` | `PENDING → PREPARING → READY_FOR_DELIVERY → COMPLETED`; `CANCELLED` a partir das ativas |
| RF-FORD-06 | Transições terminais não reabrem | `updateOrderStatusAction` | `COMPLETED` e `CANCELLED` não têm saídas |
| RF-FORD-07 | Cancelamento com motivo | `OrdersManager.tsx`; `updateOrderStatusAction` | Modal de confirmação com motivo |
| RF-FORD-08 | Reembolso automático no cancelamento pago | `db.order.updateStatus` | `refundedAt` e `refundNote` preenchidos |
| RF-FORD-09 | Visualizar receita em PDF | `OrdersManager.tsx` | `iframe` e ligação “Descarregar” |
| RF-FORD-10 | Validar ou rejeitar receita | `OrdersManager.tsx`; `validateOrderPrescriptionAction` | Aprovar avança para preparação; rejeitar cancela e repõe stock |
| RF-FORD-11 | Badges de pagamento e reembolso | `OrdersManager.tsx` | Estado legível sem depender apenas da cor |
| RF-FORD-12 | Referência de pagamento truncada | `OrdersManager.tsx` | Evita transbordo em ecrãs estreitos |

### 2.14 Painel administrativo e auditoria (`RF-ADM`)

| ID | Requisito | Implementação principal | Detalhe verificável |
|---|---|---|---|
| RF-ADM-01 | Indicadores globais | `app/dashboard/admin/AdminDashboardClient.tsx` | Farmácias pendentes/aprovadas, encomendas, utilizadores e produtos |
| RF-ADM-02 | Secções “Farmácias” e “Encomendas” | `AdminDashboardClient.tsx` → `AdminSection` | Navegação entre as duas visões |
| RF-ADM-03 | Filtros de farmácia | `AdminDashboardClient.tsx` → `FilterTab` | Pendentes, todas, aprovadas, rejeitadas/suspensas |
| RF-ADM-04 | Pesquisa de farmácia | `AdminDashboardClient.tsx` | Nome, NIF, responsável técnico |
| RF-ADM-05 | Filtro por província | `AdminDashboardClient.tsx` | Select com províncias de Angola |
| RF-ADM-06 | Visualizar documentos submetidos | `DocumentViewerModal.tsx`; `AdminDashboardClient.tsx` → `openDocumentViewer` | Alvará e licença MINSA |
| RF-ADM-07 | Aprovar farmácia | `app/actions/auth.ts` → `approvePharmacyAction` | Exige `ADMIN`; atualiza estado e revalida o painel |
| RF-ADM-08 | Rejeitar farmácia com motivo | `RejectionModal.tsx`; `rejectPharmacyAction` | Motivo obrigatório |
| RF-ADM-09 | Suspender farmácia aprovada | `AdminDashboardClient.tsx`; `suspendPharmacyAction` | Estado `SUSPENDED` com motivo |
| RF-ADM-10 | Lista global de encomendas | `AdminDashboardClient.tsx` | Filtro `ALL`, `MSRM`, `PENDING_RX` |
| RF-ADM-11 | Acesso ao Centro de QA | `app/dashboard/admin/page.tsx` | Botão “Centro de QA” visível apenas no painel admin |
| RF-ADM-12 | Logout administrativo | `app/dashboard/admin/page.tsx`; `logoutAction` | Formulário com server action |

### 2.15 Centro de Testes e QA (`RF-QA`)

| ID | Requisito | Implementação principal | Detalhe verificável |
|---|---|---|---|
| RF-QA-01 | Acesso exclusivo a administrador autenticado | `proxy.ts`; `app/testing/page.tsx`; `assertQaAccess` | Três camadas independentes |
| RF-QA-02 | Troca de persona | `app/testing/TestingDashboardClient.tsx`; `switchPersonaAction` | Assume sessão de utente, farmácia, admin ou visitante |
| RF-QA-03 | Atalhos para todas as rotas críticas | `TestingDashboardClient.tsx` → `QUICK_ROUTES` | Catálogo, carrinho, pedidos, dashboards, login e registos |
| RF-QA-04 | Simulador E2E de encomenda | `TestingDashboardClient.tsx` → `WORKFLOW`; `createTestOrderAction` | Escolhe utente, produto, província, município e pagamento |
| RF-QA-05 | Avançar estado de encomenda de teste | `advanceOrderStatusTestAction` | Percorre o ciclo operacional |
| RF-QA-06 | Validar/rejeitar receita de teste | `validatePrescriptionTestAction` | Testa o fluxo MSRM |
| RF-QA-07 | Confirmar pagamento de teste | `confirmPaymentTestAction` | Marca a encomenda como paga |
| RF-QA-08 | Alterar estado de farmácia | `setPharmacyStatusTestAction` | `PENDING`, `APPROVED`, `REJECTED`, `SUSPENDED` |
| RF-QA-09 | Repor a base de dados semente | `resetDatabaseTestAction`; `resetSeedDatabase` | Limpa mapas e volta a semear |
| RF-QA-10 | Suite automatizada de 10 testes | `app/actions/testing.ts` → `runAutomatedQaSuiteAction` | `qa-01` a `qa-10` (ver 2.15.1) |
| RF-QA-11 | Inspetor de dados e logs | `TestingDashboardClient.tsx` → `INSPECTOR` | Encomendas, produtos, farmácias, utilizadores e log SMS/WhatsApp |
| RF-QA-12 | Encomendas de teste não deixam lixo | `createTestOrderAction` | Encomenda temporária `CF-QA-*` eliminada após validação de stock |

#### 2.15.1 Suite `qa-01` a `qa-10`

| ID | Categoria | Teste | Código |
|---|---|---|---|
| `qa-01` | Segurança & Criptografia | Hash PBKDF2-SHA512 e verificação timing-safe | `runAutomatedQaSuiteAction` |
| `qa-02` | Segurança & Criptografia | Assinatura HMAC-SHA256 e rejeição de token adulterado | `runAutomatedQaSuiteAction` |
| `qa-03` | Validadores Angola | Normalização de telefone `+244 9XX XXX XXX` | `runAutomatedQaSuiteAction` |
| `qa-04` | Validadores Angola | NIF de 10 dígitos e política de senha forte | `runAutomatedQaSuiteAction` |
| `qa-05` | Conformidade MINSA | Obrigatoriedade de alvará, licença MINSA e OFA | `runAutomatedQaSuiteAction` |
| `qa-06` | Logística Angola | Taxas de Luanda, províncias e Click & Collect | `runAutomatedQaSuiteAction` |
| `qa-07` | Pagamentos EMIS | Referência EMIS e push MCX Express | `runAutomatedQaSuiteAction` |
| `qa-08` | RBAC & Marketplace | Catálogo apenas com farmácias `APPROVED` | `runAutomatedQaSuiteAction` |
| `qa-09` | Transações & Stock | Decréscimo e reposição automática no cancelamento | `runAutomatedQaSuiteAction` |
| `qa-10` | Notificações Angola | Templates SMS e WhatsApp para todos os eventos | `runAutomatedQaSuiteAction` |

### 2.16 Notificações (`RF-NOT`)

| ID | Requisito | Implementação principal | Detalhe verificável |
|---|---|---|---|
| RF-NOT-01 | Gerar SMS e WhatsApp por evento | `lib/notifications/orderNotifications.ts` → `formatOrderNotificationMessage` | Eventos: criada, confirmada, em rota, entregue, cancelada |
| RF-NOT-02 | Diferenciar entrega e levantamento | `orderNotifications.ts` | Texto específico para `STORE_PICKUP` |
| RF-NOT-03 | Registar notificações na encomenda | `dispatchOrderNotification`; `db.order.updateStatus` | `notificationsLog` |
| RF-NOT-04 | Notificação não quebra a transação | `db.order.updateStatus` | `try/catch` em torno do envio |
| RF-NOT-05 | Mensagens em português de Angola | `orderNotifications.ts` | Valores formatados com `pt-AO` e Kz |

### 2.17 Landing page e páginas de sistema (`RF-SITE`)

| ID | Requisito | Implementação principal | Detalhe verificável |
|---|---|---|---|
| RF-SITE-01 | Landing com proposta de valor e três perfis | `app/page.tsx` | Cartões “Utente / cliente”, “Farmácia & distribuidor”, “Auditoria & fiscalização” |
| RF-SITE-02 | Metadados globais e Open Graph | `app/layout.tsx` → `metadata`, `viewport` | Título, descrição, locale `pt_AO`, `themeColor #0B6B63` |
| RF-SITE-03 | 404 personalizada | `app/not-found.tsx` | Ações para catálogo e início |
| RF-SITE-04 | Limite de erro de rota | `app/error.tsx` | Recuperação sem perder o layout |
| RF-SITE-05 | Limite de erro global | `app/global-error.tsx` | Fallback de último recurso |
| RF-SITE-06 | Favicon e idioma | `app/favicon.ico`; `app/layout.tsx` → `<html lang="pt">` | Idioma declarado no documento |

### 2.18 Navegação e portal do perfil (`RF-NAV`)

| ID | Requisito | Implementação principal | Detalhe verificável |
|---|---|---|---|
| RF-NAV-01 | Navbar ciente da sessão | `components/marketplace/MarketplaceNavbar.tsx` → `user` | Recebe `fullName`, `role` e `accountHref` |
| RF-NAV-02 | Logotipo leva ao portal do perfil | `MarketplaceNavbar.tsx` → `homeHref`; `lib/auth/portal.ts` → `getPortalPath` | `CUSTOMER` → `/dashboard/customer`; `PHARMACY_OWNER` → `/dashboard/pharmacy`; `ADMIN` → `/dashboard/admin` |
| RF-NAV-03 | “Perfil” em vez de “Entrar” quando há sessão | `MarketplaceNavbar.tsx` | Visitante vê “Entrar” com `redirect` seguro |
| RF-NAV-04 | Logout na navbar | `MarketplaceNavbar.tsx`; `logoutAction` | Formulário com botão “Sair” (ícone no mobile) |
| RF-NAV-05 | Contador do carrinho | `MarketplaceNavbar.tsx`; `useCart` | `aria-label` com número de itens |
| RF-NAV-06 | Bottom tab bar mobile | `MarketplaceNavbar.tsx` → `TabItem` | Início, Marketplace, Receitas, Pedidos, Perfil |
| RF-NAV-07 | Layouts passam a sessão à navbar | `app/marketplace/layout.tsx`, `app/cart/layout.tsx`, `app/orders/layout.tsx` | `getCurrentSession()` + `getPortalPath()` |
| RF-NAV-08 | Rotas dinâmicas por dependerem da sessão | layouts e páginas | `await connection()` e `export const instant = false` |

### 2.19 Dados semente e persistência (`RF-DB`)

| ID | Requisito | Implementação principal | Detalhe verificável |
|---|---|---|---|
| RF-DB-01 | Persistência PostgreSQL com Prisma | `lib/db.ts`, `lib/db/client.ts` | Todas as entidades em tabelas; cliente singleton por processo |
| RF-DB-02 | Seed explícito e idempotente | `prisma/seed.ts` → `seedDatabase` | `upsert` por id; bloqueado em produção salvo `ALLOW_DEMO_SEED=true` |
| RF-DB-03 | Datas de seed estáveis | `lib/db/seed.ts` → `SEED_REFERENCE_MS` | Evita `Date.now()` no build/prerender |
| RF-DB-04 | Contas de demonstração | `seedDatabase` | Admin, farmácias e utentes; só com `ALLOW_DEMO_SEED` ativo |
| RF-DB-05 | Catálogo semente | `seedDatabase` | Produtos com preço, stock, DCI e flag de receita |
| RF-DB-06 | Encomendas semente | `seedDatabase` | `ord-001` a `ord-004`, em estados diferentes |
| RF-DB-07 | Reset para QA | `resetSeedDatabase` | Limpa tabelas e volta a semear |
| RF-DB-08 | Procura por telefone normalizado | `user.findByEmailOrPhone` | Compara apenas os 9 dígitos nacionais |
| RF-DB-09 | Reposição de stock centralizada | `order.updateStatus` | Qualquer cancelamento repõe stock uma vez, em transação |
| RF-DB-10 | Reembolso centralizado | `order.updateStatus` | Qualquer ator que cancele gera o mesmo registo |
| RF-DB-11 | Migrações versionadas | `prisma/migrations/*` | `prisma migrate deploy` em produção |
| RF-DB-12 | Administrador inicial em produção | `scripts/create-admin.ts` | Só cria ADMIN a partir de env; recusa promover contas existentes de outro papel |

---

## 3. Regras de negócio transversais

| ID | Regra | Implementação |
|---|---|---|
| RN-01 | Só farmácias `APPROVED` aparecem no catálogo | `db.product.listActiveWithPharmacy` e `findByIdWithPharmacy` |
| RN-02 | Uma farmácia `PENDING`, `REJECTED` ou `SUSPENDED` não gere inventário nem encomendas | `proxy.ts`; `getAuthenticatedApprovedPharmacy` |
| RN-03 | O preço cobrado é sempre o preço da BD, nunca o do carrinho | `placeOrderAction` |
| RN-04 | O stock é reservado de forma atómica antes de criar a encomenda | `db.product.decrementStock` |
| RN-05 | Se uma encomenda multi-farmácia falhar, todas as reservas são revertidas | `releaseReservedStock` |
| RN-06 | MSRM exige receita e validação do RT antes de `PREPARING` | `placeOrderAction`; `updateOrderStatusAction` |
| RN-07 | Cancelamento repõe stock e, se paga, regista reembolso | `db.order.updateStatus` |
| RN-08 | Uma encomenda `COMPLETED` ou `CANCELLED` é terminal | `updateOrderStatusAction`; `cancelOrder` |
| RN-09 | A taxa de entrega é multiplicada pelo número de farmácias distintas | `app/cart/page.tsx` |
| RN-10 | Levantamento em balcão não paga entrega | `calculateDeliveryFee` |
| RN-11 | O utente só vê e cancela as suas próprias encomendas | `listByCustomer`; `cancelCustomerOrderAction` |
| RN-12 | A farmácia só vê e altera as suas próprias encomendas/produtos | `listByPharmacy`; verificações de `pharmacyId` |
| RN-13 | O QA só existe para administradores autenticados, em qualquer ambiente | `proxy.ts`; gate de página; `assertQaAccess` |
| RN-14 | O número de encomenda tem de ser único | `order.existsByOrderNumber` |
| RN-15 | O utente anónimo é enviado para o login com `redirect` interno | `proxy.ts`; `safeRedirect` |

### 3.1 Máquina de estados da encomenda

```
PENDING ──► PREPARING ──► READY_FOR_DELIVERY ──► COMPLETED
   │            │                  │
   └────────────┴──────────────────┴──► CANCELLED
```

- Implementação: `app/actions/pharmacy.ts` → `allowedTransitions`.
- `COMPLETED` e `CANCELLED` não têm transições de saída.
- A validação da receita aprovada força `PENDING → PREPARING`.
- A rejeição da receita força `CANCELLED` com motivo.

### 3.2 Máquina de estados da farmácia

```
PENDING ──► APPROVED ──► SUSPENDED
   │            │
   └──► REJECTED└──► REJECTED
```

- Implementação: `lib/db.ts` → `pharmacyProfile.updateStatus`.
- Ações: `approvePharmacyAction`, `rejectPharmacyAction`, `suspendPharmacyAction`.
- O estado é sempre relido da BD no proxy e nas ações críticas.

---

## 4. Requisitos não funcionais

### 4.1 Segurança (`RNF-SEC`)

| ID | Requisito | Implementação | Como verificar |
|---|---|---|---|
| RNF-SEC-01 | Senhas nunca são guardadas em claro | `lib/auth/crypto.ts` → `hashPassword` | Hash PBKDF2-SHA512, 100 000 iterações, salt aleatório de 16 bytes |
| RNF-SEC-02 | Comparação de senhas resistente a timing attacks | `verifyPassword` | `crypto.timingSafeEqual` |
| RNF-SEC-03 | Tokens de sessão assinados com HMAC-SHA256 | `signSessionToken`, `verifySessionToken` | Formato JWT HS256; assinatura verificada antes do JSON |
| RNF-SEC-04 | Produção falha se `JWT_SECRET` não existir | `getSecretKey` | Lança erro em `NODE_ENV=production` sem segredo |
| RNF-SEC-05 | Cookie de sessão protegido | `createSession` | `httpOnly`, `secure` em produção, `sameSite=lax` |
| RNF-SEC-06 | Defesa em profundidade no controlo de acesso | `proxy.ts` + gates de página + ações | Nenhuma rota privada depende de uma única camada |
| RNF-SEC-07 | Proteção anti-IDOR | `customer.ts`, `pharmacy.ts` | Toda a operação compara o recurso com o utilizador/farmácia da sessão |
| RNF-SEC-08 | Validação de entrada no servidor | `lib/auth/validators.ts`; `placeOrderAction`; `createProductAction` | Nunca confiar apenas na validação do browser |
| RNF-SEC-09 | Cabeçalhos de segurança HTTP | `next.config.ts` → `securityHeaders` | CSP, `X-Frame-Options: DENY`, `nosniff`, HSTS, Referrer-Policy, Permissions-Policy |
| RNF-SEC-10 | Limite de payload de server actions | `next.config.ts` → `serverActions.bodySizeLimit` | `12mb`, alinhado com o limite de 5 MB da receita + overhead |
| RNF-SEC-11 | Limite de upload de receita | `placeOrderAction` | Máximo 5 MB; tipos MIME fechados |
| RNF-SEC-12 | Erros não revelam existência de recursos alheios | `app/cart/success/page.tsx` | Encomenda de outro utente é tratada como “não encontrada” |
| RNF-SEC-13 | Open redirect bloqueado | `app/auth/login/LoginForm.tsx` → `safeRedirect` | Só same-origin |
| RNF-SEC-14 | QA não fica exposto por engano em produção | `demoModeEnabled`; `proxy.ts`; `app/testing/page.tsx`; `assertQaAccess` | Sem `ALLOW_DEMO_SEED=true` a rota devolve 404 e as ações recusam |
| RNF-SEC-15 | Dados sensíveis não saem no snapshot de QA | `app/actions/testing.ts` → `sanitizeUsers` | `passwordHash` não é incluído em `SafeUserSnapshot` |
| RNF-SEC-16 | Credenciais de demonstração não entram em produção | `lib/auth/demoCredentials.ts`; `app/auth/login/page.tsx` | Sem `ALLOW_DEMO_SEED=true`, `getDemoCredentials()` devolve `null` e o painel não renderiza o preenchimento rápido |
| RNF-SEC-17 | Rate limiting persistente por IP/identificador | `lib/security/rateLimit.ts`; `RateLimitBucket` | Janela fixa em PostgreSQL; sobrevive a reinícios e é partilhada entre instâncias |
| RNF-SEC-18 | Resposta HTTP 429 em surtos | `proxy.ts` | POSTs a login/registo/checkout devolvem `429` com `Retry-After` acima do limite |
| RNF-SEC-19 | Chaves de rate limiting sem PII | `hashRateLimitValue` | IPs e identificadores são guardados apenas como SHA-256 truncado |
| RNF-SEC-20 | Bloqueio temporário com feedback | `app/actions/auth.ts`; `app/actions/customer.ts` | Mensagem “Demasiadas tentativas” e `retryAfterSeconds`; login bem-sucedido limpa o contador do identificador |
| RNF-AUD-01 | Registo persistente de ações sensíveis | `lib/audit.ts`; `AuditLog` | Aprovação/rejeição/suspensão de farmácia, encomendas, reembolsos, validação de receita e impersonação QA ficam em `audit_logs` |
| RNF-AUD-02 | Auditoria não quebra a operação | `writeAuditLog` | Falha de escrita é registada em log e a ação principal continua |
| RNF-AUD-03 | Consulta e exportação pelo administrador | `app/dashboard/admin/audit` | Filtros por ação/entidade/texto, paginação e exportação CSV com BOM |
| RNF-AUD-04 | Tentativas de acesso administrativo auditadas | `loginAdminAction` | `ADMIN_LOGIN_DENIED` com motivo e e-mail tentado, sem palavra-passe |
| RNF-SEC-21 | Sessões versionadas e revogáveis | `SessionPayload.sessionVersion`; `getCurrentSession`; `proxy.ts` | Tokens de versões antigas são recusados mesmo com assinatura válida; conta inativa também perde acesso |
| RNF-SEC-22 | Alteração de palavra-passe segura | `app/actions/security.ts`; `db.user.changePassword` | Exige palavra-passe atual, impede reutilização, valida força e revoga as outras sessões |
| RNF-SEC-23 | Revogação manual de sessões | `revokeOtherSessionsAction` | Encerra todas as outras sessões e mantém o dispositivo atual ligado |
| RNF-SEC-24 | Página de segurança para todos os papéis | `app/dashboard/security`, `app/dashboard/customer/profile` | Farmácia e administração gerem palavra-passe e sessões em rota própria; no utente a segurança está integrada no perfil |

### 4.2 Privacidade e conformidade (`RNF-PRIV`)

| ID | Requisito | Implementação | Como verificar |
|---|---|---|---|
| RNF-PRIV-01 | Receita médica tratada como dado sensível | `placeOrderAction`; `OrdersManager.tsx` | Documento apenas no fluxo utente → farmácia/admin |
| RNF-PRIV-02 | Acesso à receita limitado pela propriedade da encomenda | `db.order.listByPharmacy`, `listByCustomer`; proxy | Farmácia só vê as suas encomendas |
| RNF-PRIV-03 | Dados pessoais mínimos | `DbUser`, `DbPharmacyProfile` | Apenas nome, contacto, NIF e morada necessários |
| RNF-PRIV-04 | Trilho de auditoria das decisões | `trackingHistory`; `verifiedById`; `prescriptionValidatedBy` | Quem alterou, quando e porquê |
| RNF-PRIV-05 | Conformidade MINSA/ARMED/OFA refletida no produto | `ComplianceAlertBanner.tsx`; textos de receita; `validatePharmacyRegistration` | Avisos legais e campos obrigatórios |
| RNF-PRIV-06 | Notificações apenas para o telefone da encomenda | `dispatchOrderNotification` | `recipientPhone: order.customerPhone` |
| RNF-PRIV-07 | Termos, Privacidade e Cookies publicados | `app/legal/layout.tsx`, `app/legal/terms`, `app/legal/privacy`, `app/legal/cookies` | Rodapé do site/marketplace/auth com ligações para `/legal/*` |
| RNF-PRIV-08 | Consentimento obrigatório e versionado no registo | `app/actions/auth.ts`; `prisma/schema.prisma` → `termsAcceptedAt`, `termsVersion`; `lib/legal.ts` → `TERMS_VERSION` | Registo sem aceitação é recusado no servidor; versão guardada na conta |
| RNF-PRIV-09 | Política de retenção e direitos do titular publicados | `app/legal/privacy/page.tsx`; `PRIVACY_EMAIL` | Prazos por categoria e canal para acesso/eliminação |

### 4.3 Desempenho e fiabilidade (`RNF-PERF` / `RNF-REL`)

| ID | Requisito | Implementação | Como verificar |
|---|---|---|---|
| RNF-PERF-01 | Renderização no servidor por omissão | App Router; Server Components em `app/*/page.tsx` | `'use client'` só em componentes interativos |
| RNF-PERF-02 | Ilhas de cliente pequenas | `MarketplaceClient`, `ProductCard`, `CustomerOrdersClient`, `InventoryManager`, `OrdersManager` | Separação server/client |
| RNF-PERF-03 | Catálogo transmitido com skeleton | `app/marketplace/page.tsx` → `Suspense`, `MarketplaceCatalogFallback` | Primeiro paint sem bloquear na BD |
| RNF-PERF-04 | Filtragem do catálogo memoizada | `MarketplaceClient.tsx` → `useMemo` | Evita recalcular em cada render |
| RNF-PERF-05 | Imagens com carregamento diferido | `ProductCard.tsx` | `loading="lazy"`, `decoding="async"`, dimensões explícitas |
| RNF-PERF-06 | Leituras dinâmicas fora do build | `connection()` nas páginas/layouts | `app/marketplace`, `app/cart`, `app/orders`, dashboards, `/testing` |
| RNF-PERF-07 | Rotas dependentes de sessão não são congeladas | `export const instant = false` | Layouts e páginas indicadas |
| RNF-PERF-08 | Consultas indexadas na BD | `prisma/schema.prisma` | Índices por farmácia, estado, cliente e data |
| RNF-REL-01 | Seed não corre em produção por engano | `prisma/seed.ts` | Exige `ALLOW_DEMO_SEED=true` fora de desenvolvimento |
| RNF-REL-02 | Sem sobrevenda em pedidos concorrentes | `decrementStock` | `UPDATE ... WHERE stock >= quantity` atómico |
| RNF-REL-03 | Reembolso único | `order.updateStatus` | Transação com lock `FOR UPDATE` e `!refundedAt` |
| RNF-REL-04 | Notificações não quebram operações | `try/catch` em `order.create` e `updateStatus` | Falha de notificação é silenciosa |
| RNF-REL-05 | Rollback multi-farmácia | `releaseReservedStock` | Reposição de todas as reservas via `incrementStock` |
| RNF-REL-06 | Erros de UI recuperáveis | `app/error.tsx`, `app/global-error.tsx` | Botão de recuperação |
| RNF-REL-07 | Datas de seed determinísticas | `SEED_REFERENCE_MS` | Build sem valores instáveis |

### 4.4 Acessibilidade (`RNF-A11Y`)

| ID | Requisito | Implementação | Como verificar |
|---|---|---|---|
| RNF-A11Y-01 | Idioma do documento | `app/layout.tsx` | `<html lang="pt">` |
| RNF-A11Y-02 | Todos os campos têm label visível | `components/ui/Input.tsx`, `Select.tsx`, `Textarea.tsx` | `label` + `htmlFor`; `useId` |
| RNF-A11Y-03 | Erros e dicas associados ao campo | `Input.tsx` | `aria-describedby`, `aria-invalid`, `aria-live="polite"` |
| RNF-A11Y-04 | Diálogos acessíveis | `components/ui/Modal.tsx` | `role="dialog"`, `aria-modal`, foco no painel, `Escape`, backdrop, scroll bloqueado |
| RNF-A11Y-05 | Separadores com semântica | `login/page.tsx`, `PharmacyDashboardClient.tsx`, `TestingDashboardClient.tsx` | `role="tablist"`, `role="tab"`, `aria-selected`, `aria-controls` |
| RNF-A11Y-06 | Botões de ícone com nome acessível | `ProductCard.tsx`, `InventoryManager.tsx`, `Modal.tsx` | `aria-label` descritivo |
| RNF-A11Y-07 | Estado nunca só por cor | `OrderStatusBadge.tsx`, `VerificationBadge.tsx`, `Badge.tsx` | Ícone + texto + cor |
| RNF-A11Y-08 | Foco visível | `app/globals.css` | `:focus-visible` com contorno `2px` teal e offset |
| RNF-A11Y-09 | Movimento reduzido respeitado | `app/globals.css` | `prefers-reduced-motion` desativa animações |
| RNF-A11Y-10 | Imagens com texto alternativo | `ProductCard.tsx`, `ProductDetailClient.tsx` | `alt` com nome, dosagem e apresentação |
| RNF-A11Y-11 | Navegação por teclado | `Modal.tsx`; botões nativos; links | Sem `div` clicável onde existe `button`/`a` |
| RNF-A11Y-12 | Alvos de toque mínimos | `Button.tsx`, filtros, navbar, `dashboard/customer/page.tsx` | `min-h-11` (44px) ou `h-12` (48px) |
| RNF-A11Y-13 | Contraste de texto ≥ 4.5:1 | `app/globals.css` → `--color-info/success/warning/danger` | Tokens escurecidos; Lighthouse 100; badge “Em preparação” 5.87:1 |

### 4.5 Design system e responsividade (`RNF-DS`)

| ID | Requisito | Implementação | Como verificar |
|---|---|---|---|
| RNF-DS-01 | Neutros claros e teal como única cor de marca | `app/globals.css` → `@theme` | `--color-brand: #0b6b63`; superfícies `#fdfcfc`, `#f1eeee`, `#ffffff` |
| RNF-DS-02 | Tipografia Inter + IBM Plex Mono | `app/layout.tsx`; `globals.css` | `--font-sans`, `--font-mono` |
| RNF-DS-03 | Raios 4 / 8 / 12 px | `globals.css` → `--radius-sm/md/lg` | Badges 4px, botões/inputs 8px, cartões 12px |
| RNF-DS-04 | Superfícies planas, sem sombras | `Card.tsx`, `globals.css` | Apenas bordas e mudança de fundo |
| RNF-DS-05 | Botões com altura mínima de 44px | `Button.tsx` → `sizeClasses` | `md: min-h-11`, `lg: min-h-12` |
| RNF-DS-06 | Inputs com 48px e texto de 16px | `Input.tsx`, `Select.tsx` | Evita zoom automático no iOS |
| RNF-DS-07 | Ícones exclusivamente `lucide-react` | Todos os componentes | Sem emojis na UI |
| RNF-DS-08 | Sem classes da paleta antiga | Todos os ecrãs migrados | Usar tokens `brand`, `ink`, `surface`, `text-*` |
| RNF-DS-09 | Cartões de produto uniformes | `ProductCard.tsx` | `flex h-full flex-col`, rodapé fixo, nome em `line-clamp-2`, botão `w-full` com `truncate` |
| RNF-DS-10 | Grelha sem transbordo | `MarketplaceClient.tsx`; `app/marketplace/page.tsx` | 1 coluna até 480px, 2 até `xl`, 3 em ecrãs grandes |
| RNF-DS-11 | Sidebar de filtros fixa | `MarketplaceClient.tsx` | 280px em `lg` |
| RNF-DS-12 | Mobile-first e sem scroll horizontal | Layouts e componentes | Verificar 320–1440px |
| RNF-DS-13 | Copy em português de Angola | Todo o produto | “Encomenda”, “farmácia”, “utente”, “Kz” |
| RNF-DS-14 | Valores monetários com `Intl.NumberFormat('pt-AO')` | `lib/utils/format.ts` → `formatKz` | Ex.: `1 500,00 Kz` |
| RNF-DS-15 | Datas em `dd/mm/aaaa` | `formatDate` | `Intl.DateTimeFormat('pt-AO')` |
| RNF-DS-16 | Quantidades com separador de milhares | `formatQuantity` | `Intl.NumberFormat('pt-AO')` |

### 4.6 SEO e metadados (`RNF-SEO`)

| ID | Requisito | Implementação |
|---|---|---|
| RNF-SEO-01 | Metadados globais com template de título | `app/layout.tsx` → `metadata` |
| RNF-SEO-02 | Open Graph e Twitter Card | `app/layout.tsx` |
| RNF-SEO-03 | `robots` index/follow | `app/layout.tsx` |
| RNF-SEO-04 | Metadados por página | `app/marketplace/page.tsx`, `app/orders/page.tsx`, `app/testing/page.tsx`, `app/cart/success/page.tsx` |
| RNF-SEO-05 | Metadados dinâmicos de produto | `app/marketplace/[productId]/page.tsx` → `generateMetadata` |
| RNF-SEO-06 | Estrutura semântica de cabeçalhos | `h1` por página, `h2`/`h3` nas secções |

### 4.7 Manutenibilidade e testabilidade (`RNF-MNT`)

| ID | Requisito | Implementação |
|---|---|---|
| RNF-MNT-01 | TypeScript estrito | `tsconfig.json` → `"strict": true` |
| RNF-MNT-02 | Alias de importação `@/*` | `tsconfig.json` → `paths` |
| RNF-MNT-03 | Design system centralizado | `components/ui/index.ts` |
| RNF-MNT-04 | Utilitários sem dependências externas | `lib/utils/cn.ts` |
| RNF-MNT-05 | Contratos de ação tipados | `ActionResponse`, `PlaceOrderResult`, `TestingSnapshot`, `QaTestResult` |
| RNF-MNT-06 | Separação por domínio | `app/actions/{auth,customer,pharmacy,testing}.ts` |
| RNF-MNT-07 | Comentários de intenção em português | Ficheiros de ações, `db.ts`, `proxy.ts` |
| RNF-MNT-08 | Lint e build obrigatórios | `npm run lint`, `npx tsc --noEmit`, `npm run build` |
| RNF-MNT-09 | Suite de regressão embutida | `runAutomatedQaSuiteAction` |
| RNF-MNT-10 | Sem dependências de UI pesadas | Apenas `lucide-react` para ícones |

### 4.8 Observabilidade e operação (`RNF-OBS` / `RNF-OPS`)

| ID | Requisito | Implementação |
|---|---|---|
| RNF-OBS-01 | Histórico de estados por encomenda | `order.trackingHistory` |
| RNF-OBS-02 | Registo de notificações | `order.notificationsLog` |
| RNF-OBS-03 | Registo de validações e rejeições | `prescriptionValidatedBy`, `verifiedById`, `rejectionReason` |
| RNF-OBS-04 | Inspetor de dados no QA | `TestingDashboardClient.tsx` → `INSPECTOR` |
| RNF-OBS-05 | Erros de UI visíveis e recuperáveis | `Alert`, `error.tsx`, `global-error.tsx` |
| RNF-OPS-01 | Segredo de produção configurável | `.env.example` → `JWT_SECRET` |
| RNF-OPS-02 | URL pública configurável | `app/layout.tsx` → `NEXT_PUBLIC_SITE_URL` |
| RNF-OPS-03 | Scripts de desenvolvimento | `package.json` → `dev`, `build`, `start`, `lint` |
| RNF-OPS-04 | Build com Turbopack e Tailwind 4 | `next.config.ts` → `turbopack.rules`, `@tailwindcss/turbopack` |
| RNF-OPS-05 | Cache Components ativado | `next.config.ts` → `cacheComponents: true` |
| RNF-OPS-06 | Pré-carregamento parcial | `next.config.ts` → `partialPrefetching: true` |
| RNF-OPS-07 | Health check operacional | `app/api/health/route.ts` → `200`/`503` com estado da BD e configuração |
| RNF-OPS-08 | CI obrigatório | `.github/workflows/ci.yml` → migrações, seed de CI, tipos, lint, build e smoke |
| RNF-OPS-09 | Logs de erro estruturados e sem PII | `instrumentation.ts` → JSON com redação de e-mail/telefone/UUID/números |
| RNF-OPS-10 | Encaminhamento de erros para monitorização | `instrumentation.ts` → `ERROR_WEBHOOK_URL` opcional |
| RNF-OPS-11 | Backup e restauro documentados | `scripts/backup-db.ts`, `scripts/restore-db.ts`, README → `pg_dump`/`pg_restore` |

---

## 5. Arquitetura

### 5.1 Estilo arquitetural

A CasaFarma adota um **monólito modular server-first**, organizado por **camadas** e por **domínio de funcionalidade**, sobre o App Router do Next.js 16.

```
┌──────────────────────────────────────────────────────────────┐
│ Apresentação                                                  │
│ app/**/page.tsx, layout.tsx, components/**                    │
│ Server Components por omissão + ilhas 'use client'            │
└──────────────────────────────┬───────────────────────────────┘
                               │ chamadas tipadas
┌──────────────────────────────▼───────────────────────────────┐
│ Aplicação / Casos de uso                                      │
│ app/actions/auth.ts, customer.ts, pharmacy.ts, testing.ts     │
│ 'use server'; validação, autorização, orquestração            │
└──────────────────────────────┬───────────────────────────────┘
                               │ funções puras / serviços
┌──────────────────────────────▼───────────────────────────────┐
│ Domínio                                                       │
│ lib/auth, lib/logistics, lib/payments, lib/notifications      │
│ regras de Angola, validadores, cálculo de taxas, templates    │
└──────────────────────────────┬───────────────────────────────┘
                               │
┌──────────────────────────────▼───────────────────────────────┐
│ Dados                                                         │
│ lib/db.ts — Prisma/PostgreSQL, seed, transações de stock    │
└──────────────────────────────┬───────────────────────────────┘
                               │
┌──────────────────────────────▼───────────────────────────────┐
│ Infraestrutura transversal                                    │
│ proxy.ts (RBAC), next.config.ts (CSP), env, metadata          │
└──────────────────────────────────────────────────────────────┘
```

### 5.2 Camadas e responsabilidades

| Camada | Pasta/ficheiro | Responsabilidade | Não deve fazer |
|---|---|---|---|
| Apresentação | `app/**`, `components/**` | Renderizar, recolher input, mostrar estado | Aceder diretamente a segredos ou decidir autorização final |
| Aplicação | `app/actions/**` | Validar, autorizar, orquestrar, revalidar | Renderizar JSX |
| Domínio | `lib/auth`, `lib/logistics`, `lib/payments`, `lib/notifications` | Regras puras e específicas de Angola | Depender de React |
| Dados | `lib/db.ts` | Persistência, seed, stock, estados | Conhecer detalhes de UI |
| Infraestrutura | `proxy.ts`, `next.config.ts`, `.env` | RBAC de rota, cabeçalhos, configuração | Regras de negócio |

### 5.3 Estratégia de renderização

| Situação | Estratégia | Exemplo |
|---|---|---|
| Conteúdo público estável | Server Component | `app/page.tsx` |
| Catálogo que muda em runtime | Server Component + `connection()` + `Suspense` | `app/marketplace/page.tsx` |
| Página dependente de sessão | `await connection()` + `instant = false` | `app/orders/page.tsx`, dashboards |
| Interatividade local | Client Component | `MarketplaceClient`, `CartProvider` |
| Mutações | Server Actions | `placeOrderAction`, `updateOrderStatusAction` |
| Confirmação/consulta | Server Component com `searchParams` | `app/cart/success/page.tsx` |

**Por que `connection()`:** os dados vêm de PostgreSQL e não podem ser congelados no build; `connection()` opta por renderização por pedido antes de ler sessão/BD.

**Por que `instant = false`:** evita que o Next tente pré-gerar shells estáticos para rotas cujo conteúdo depende de sessão.

### 5.4 Fluxos principais

#### Login

```
Formulário (client)
  → login*Action (server)
    → db.user.findByEmailOrPhone
    → verifyPassword (PBKDF2 + timingSafeEqual)
    → createSession (HMAC + cookie HTTP-Only)
    → redirectUrl por papel
  → router.replace(safeRedirect(...))
```

#### Catálogo

```
MarketplacePage (server)
  → Suspense
    → MarketplaceCatalog (server)
      → connection()
      → db.product.listActiveWithPharmacy()
        → filtra isActive
        → junta farmácia
        → exige statusVerificacao === 'APPROVED'
      → MarketplaceClient (client)
        → pesquisa/filtros/ordenação em useMemo
```

#### Checkout

```
CartPage (client)
  → valida endereço, telefone, receita e pagamento
  → placeOrderAction (server)
    → valida sessão CUSTOMER
    → valida método, telefone e morada
    → confirma preços na BD
    → agrega quantidades e verifica stock
    → agrupa por farmácia real
    → valida receita (MIME/tamanho/Data URL)
    → calculateDeliveryFee
    → decrementStock (atómico; rollback em falha)
    → generateAngolaPaymentDetails
    → db.order.create por farmácia
    → dispatchOrderNotification
  → /cart/success?orderIds=…
```

#### Ciclo da farmácia

```
OrdersManager (client)
  → updateOrderStatusAction / validateOrderPrescriptionAction
    → getAuthenticatedApprovedPharmacy
    → verifica order.pharmacyId === profile.id
    → valida transição
    → db.order.updateStatus
      → trackingHistory
      → reposição de stock se CANCELLED
      → reembolso se paga
      → notificações
    → revalidatePath
```

### 5.5 Persistência PostgreSQL

A implementação usa **PostgreSQL através de Prisma**:

- Modelo em `prisma/schema.prisma` e migrações versionadas em `prisma/migrations/`.
- Cliente singleton em `lib/db/client.ts`.
- `lib/db.ts` mantém a interface pública (`db.user`, `db.pharmacyProfile`,
  `db.product`, `db.order`) e converte linhas Prisma para tipos de domínio.
- Seed idempotente em `lib/db/seed.ts`, desativado em produção.
- Operações críticas (stock, cancelamento, reembolso) usam transações e
  `UPDATE ... WHERE` para evitar sobrevenda e dupla reposição.

Em desenvolvimento local, `bun run db:dev` sobe um PostgreSQL embutido em
`.pgdata`; em produção usa-se `DATABASE_URL` para um serviço gerido.

### 5.6 Segurança em profundidade

| Camada | Mecanismo | Ficheiro |
|---|---|---|
| Borda | Cabeçalhos CSP/HSTS/XFO | `next.config.ts` |
| Rota | Proxy RBAC com estado vivo | `proxy.ts` |
| Página | Gate de sessão no servidor | `app/dashboard/*/page.tsx`, `app/testing/page.tsx` |
| Ação | Sessão + papel + propriedade | `app/actions/*.ts` |
| Dados | Filtros por dono/farmácia | `lib/db.ts` |
| Sessão | HMAC + expiração + cookie seguro | `lib/auth/*` |
| Credenciais | PBKDF2 + salt + timing-safe | `lib/auth/crypto.ts` |
| Entrada | Validadores e allowlists | `lib/auth/validators.ts`, ações |

### 5.7 Decisões arquiteturais e justificação

| Decisão | Justificação | Alternativa rejeitada |
|---|---|---|
| Next.js App Router | Server Components reduzem JS no cliente; Server Actions simplificam mutações; bom suporte a streaming | SPA React + API REST separada (mais superfície e mais código de transporte) |
| Server Actions em vez de API Routes | Contratos tipados, menos boilerplate, revalidação integrada | Route Handlers para tudo (mais verboso) |
| Monólito modular | Equipa pequena, domínio coeso, entrega rápida | Microsserviços (complexidade operacional desnecessária) |
| PostgreSQL/Prisma | Transações reais, integridade referencial, backups e escala multi-instância; adequado a dados financeiros e de saúde | Base em memória (perde dados e não escala) |
| Design system próprio | Controlo total da identidade, acessibilidade e copy angolana | Biblioteca de componentes externa (peso e estilo difícil de alinhar) |
| Tailwind 4 | Tokens no CSS, baixo runtime, consistência | CSS-in-JS (runtime extra) |
| `lucide-react` | Ícones leves e consistentes | Emojis ou ícones bitmap |
| QA embutido | Testa regras reais contra a BD real | Apenas testes externos (não cobrem o runtime) |

### 5.8 Limites arquiteturais

- Não há chamadas externas reais a EMIS, Multicaixa, SMS ou WhatsApp; os módulos são simuladores determinísticos.
- Não há upload para object storage; a receita é guardada como Data URL.
- Não há fila de eventos; notificações são síncronas e tolerantes a falha.
- Não há multi-tenant físico; o isolamento é lógico por `pharmacyId`.

---

## 6. Padrão de desenvolvimento

### 6.1 Organização de pastas

```
app/
  actions/            # Casos de uso (server actions)
  auth/               # Login e registos
  cart/               # Carrinho, checkout e confirmação
  dashboard/
    admin/            # Auditoria e homologação
    customer/         # Área do utente
    pharmacy/         # Inventário, encomendas e aviso regulatório
  marketplace/        # Catálogo e detalhe de produto
  orders/             # Acompanhamento do utente
  testing/            # QA Control Center
components/
  auth/               # Shell de autenticação
  marketplace/        # Navbar, catálogo e cartão
  orders/             # Acompanhamento do utente
  ui/                 # Design system
lib/
  auth/               # Sessão, crypto, validadores, portal
  cart/               # Contexto do carrinho
  logistics/          # Taxas de entrega
  notifications/      # Templates SMS/WhatsApp
  payments/           # Pagamentos angolanos
  utils/              # Formatação e classes
proxy.ts              # RBAC de rotas
next.config.ts        # CSP, server actions, Turbopack
```

### 6.2 Fronteira servidor/cliente

- **Server Component por omissão.** Só adicionar `'use client'` quando há estado, efeitos, eventos ou APIs do browser.
- **Nunca importar módulos de servidor em componentes cliente.** `lib/db.ts` e `lib/auth/session.ts` ficam no servidor.
- **Passar dados serializáveis** do servidor para o cliente (props simples, sem funções).
- **Client Components recebem dados iniciais** e mantêm estado local; mutações voltam por server action.
- **`key` de remount** é usado para reinicializar componentes após `router.refresh()` quando o estado local precisa de refletir dados novos (ex.: `InventoryManager` e `OrdersManager` em `PharmacyDashboardClient`).

### 6.3 Convenções de server actions

1. Ficheiro começa com `'use server'`.
2. Nome no formato `verboEntidadeAction` (`placeOrderAction`, `updateProductAction`).
3. Retorno tipado (`ActionResponse` ou equivalente), nunca `throw` para erros de negócio esperados.
4. Validar sessão e papel no início.
5. Validar propriedade do recurso (anti-IDOR).
6. Validar entradas e regras de negócio.
7. Executar a mutação na camada de dados.
8. Revalidar caminhos afetados (`revalidatePath`).
9. Devolver mensagem em português de Angola, pronta para a UI.

Exemplo de contrato:

```ts
export interface ActionResponse {
  success: boolean;
  message?: string;
  errors?: string[];
}
```

### 6.4 Validação e tratamento de erros

- **Validação no cliente** para feedback imediato.
- **Validação no servidor** como fonte de verdade.
- **Erros esperados** devolvem `{ success: false, message }`.
- **Erros inesperados** são apanhados com `try/catch` e convertidos em mensagem genérica.
- **Mensagens** não expõem stack traces nem detalhes internos.
- **Limites** (tamanho, MIME, stock, preço) são verificados antes da escrita.

### 6.5 Autorização e anti-IDOR

Padrão obrigatório em qualquer ação sobre recurso de outro ator:

```ts
// 1. Sessão e papel
const session = await getCurrentSession();
if (!session || session.role !== 'CUSTOMER') {
  return { success: false, message: 'Sessão inválida.' };
}

// 2. Propriedade
const order = await db.order.findById(orderId);
if (!order || order.customerId !== session.userId) {
  return { success: false, message: 'Encomenda não encontrada.' };
}
```

Na farmácia, o equivalente é `getAuthenticatedApprovedPharmacy()` + comparação `order.pharmacyId === profile.id` / `product.pharmacyId === profile.id`.

### 6.6 Gestão de estado

| Estado | Onde vive | Porquê |
|---|---|---|
| Carrinho | `CartProvider` + `localStorage` | Persistir entre páginas e recarregamentos |
| Filtros do catálogo | `MarketplaceClient` (useState/useMemo) | Efêmero, específico da vista |
| Passos do checkout | `app/cart/page.tsx` | Estado do formulário |
| Encomenda selecionada | `CustomerOrdersClient` | Estado de UI |
| Filtros/feedback da farmácia | `PharmacyDashboardClient` | Sobreviver ao remount de `OrdersManager` |
| Sessão | Cookie HTTP-Only + servidor | Segurança e SSR |
| Dados de negócio | `lib/db.ts` | Fonte única de verdade |

**Regra:** não duplicar dados de negócio no cliente. O cliente pode otimizar a apresentação, mas a decisão final é do servidor.

### 6.7 Design system

- **Tokens** em `app/globals.css` (`@theme`).
- **Primitivos** em `components/ui/`: `Alert`, `Badge`, `Button`, `Card`, `EmptyState`, `Input`, `Modal`, `OrderStatusBadge`, `PageHeader`, `Select`, `Spinner`, `Textarea`, `VerificationBadge`.
- **Importações** sempre por `@/components/ui/...`.
- **Classes condicionais** com `cn`.
- **Sem sombras, sem blur, sem gradientes.**
- **Teal `#0B6B63`** é a única cor de marca; cores semânticas para sucesso, aviso, perigo e informação.
- **Ícones** sempre `lucide-react`, com `aria-hidden` quando decorativos.
- **Copy** em português de Angola, sem emojis na interface.

### 6.8 Formatação e localização

- **Moeda:** `formatKz` (nunca `toLocaleString` manual na UI).
- **Datas:** `formatDate`.
- **Quantidades:** `formatQuantity`.
- **Telefones:** `normalizeAngolaPhone`.
- **NIF:** `validateAngolaNIF`.
- **Províncias:** `ANGOLA_PROVINCES` (lista de referência para formulários).
- **Textos:** `pt-AO`, tratamento por “utente”, “farmácia”, “encomenda”, “balcão”.

### 6.9 Acessibilidade por omissão

Checklist ao criar UI:

- [ ] Um `h1` por página.
- [ ] `label` visível em todos os campos.
- [ ] `aria-label` em botões só com ícone.
- [ ] Estado comunicado por ícone + texto + cor.
- [ ] Alvos de toque ≥ 44px.
- [ ] Foco visível e ordem de tabulação lógica.
- [ ] `aria-live` para erros e feedback.
- [ ] Diálogos com `role="dialog"` e foco gerido.
- [ ] Imagens com `alt` útil.
- [ ] Texto alternativo para gráficos/ícones informativos.

### 6.10 Testes e QA

Plano completo em [`docs/TESTING.md`](./TESTING.md).

- **Suite embutida:** `runAutomatedQaSuiteAction` cobre criptografia, validadores, conformidade, logística, pagamentos, RBAC, stock e notificações.
- **QA manual:** personas, simulador E2E e inspetor de dados.
- **Verificação de build:** `npx tsc --noEmit`, `npm run lint`, `npm run build`.
- **Verificação visual:** 320px a 1440px, sem overflow horizontal.
- **Verificação de segurança:** aceder a rotas privadas sem sessão e com cada papel.

### 6.11 Checklist de revisão de código

- [ ] A regra de negócio está no servidor?
- [ ] A ação valida sessão, papel e propriedade?
- [ ] Os preços e o stock vêm da BD?
- [ ] Há `revalidatePath` depois da mutação?
- [ ] A UI usa tokens e primitivos do design system?
- [ ] Não há emojis, classes antigas ou sombras?
- [ ] Os campos têm label e os ícones têm nome acessível?
- [ ] O layout funciona a 320px?
- [ ] A copy está em `pt-AO` e os valores em Kz?
- [ ] O erro é compreensível e não expõe detalhes internos?

---

## 7. Modelo de dados

### 7.1 Entidades

| Entidade | Interface | Campos principais |
|---|---|---|
| Utilizador | `DbUser` | `id`, `email`, `passwordHash`, `fullName`, `phone`, `nif`, `role`, `isActive`, `notifySms`, `notifyWhatsapp`, `termsAcceptedAt/Version`, timestamps |
| Endereço | `DbAddress` | `userId`, `label`, `province`, `municipality`, `districtOrBairro`, `street`, `buildingNumber`, `referencePoint`, `isDefault`, timestamps |
| Zona de entrega | `DbDeliveryZone` | `id`, `name`, `province`, `municipalities`, `districts`, `baseFeeAOA`, `estimatedDeliveryTime`, `description`, `isActive`, `sortOrder` |
| Farmácia | `DbPharmacyProfile` | `userId`, `tradeName`, `legalName`, `nif`, `alvaraComercialNumber/Url`, `licencaMinsaNumber/Url`, `responsavelTecnico`, `carteiraProfissional`, `statusVerificacao`, `rejectionReason`, `verifiedAt/By`, morada, contactos, `isOpen` |
| Produto | `DbProduct` | `pharmacyId`, `name`, `activeIngredient`, `dosage`, `presentation`, `description`, `category`, `price`, `stock`, `requiresPrescription`, `imageUrl`, `isActive` |
| Encomenda | `DbOrder` | `orderNumber`, `customerId/Name/Phone`, `pharmacyId`, `status`, dados de receita, valores, entrega, morada, pagamento, `trackingHistory`, `notificationsLog`, cancelamento, `items` |
| Item | `DbOrderItem` | `orderId`, `productId`, `productName`, `dosage`, `presentation`, `unitPrice`, `quantity`, `requiresPrescription`, `subtotal` |
| Passo de rastreio | `OrderTrackingStep` | `status`, `label`, `timestamp`, `description` |
| Notificação | `OrderNotificationRecord` | canal, destinatário, estado, evento, mensagem, `sentAt` |
| Pagamento | `AngolaPaymentDetails` | método, valor, `isPaid`, `paidAt`, `refundedAt/Note`, entidade/referência, telefone MCX, troco, dados bancários |

### 7.2 Enums e constantes

| Constante | Valores | Ficheiro |
|---|---|---|
| Papéis | `CUSTOMER`, `PHARMACY_OWNER`, `ADMIN` | `lib/auth/constants.ts` |
| Verificação | `PENDING`, `APPROVED`, `REJECTED`, `SUSPENDED` | `lib/auth/constants.ts` |
| Estado da encomenda | `PENDING`, `PREPARING`, `READY_FOR_DELIVERY`, `COMPLETED`, `CANCELLED` | `lib/db.ts` |
| Receita | `PENDING_VALIDATION`, `APPROVED`, `REJECTED` | `lib/db.ts` |
| Entrega | `HOME_DELIVERY`, `STORE_PICKUP` | `lib/db.ts` |
| Pagamento | `MULTICAIXA_EXPRESS`, `MULTICAIXA_REFERENCE`, `CASH_ON_DELIVERY`, `POS_ON_DELIVERY`, `BANK_TRANSFER` | `lib/payments/angolaPayments.ts` |
| Notificação | `ORDER_CREATED`, `ORDER_CONFIRMED`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED` | `lib/notifications/orderNotifications.ts` |

### 7.3 Dados semente

| Registo | ID | Credenciais / conteúdo |
|---|---|---|
| Admin | `admin-user-01` | `admin@casafarma.ao` / `AdminCasaFarma2026!` |
| Utente | `customer-user-01` | `utente@casafarma.ao` / `Utente2026!` (2 moradas e preferências SMS/WhatsApp) |
| Zonas de entrega | `delivery_zones` | 5 zonas oficiais de Luanda semeadas em PostgreSQL |
| Farmácia aprovada | `pharm-owner-approved-01` / `pharm-profile-approved-01` | `central.luanda@casafarma.ao` / `Farmacia2026!` |
| Farmácia pendente | `pharm-owner-pending-02` | Estado `PENDING` |
| Encomendas | `ord-001` a `ord-004` | Estados e métodos de pagamento variados |

### 7.4 Fórmulas

- `subtotal = Σ (preço unitário × quantidade)`
- `deliveryFee = taxa da zona × número de farmácias distintas`
- `totalAmount = subtotal + deliveryFee`
- `troco = valor entregue − totalAmount`
- `orderNumber = CF-AO-<ano>-<5 dígitos>`

---

## 8. Mapa de ficheiros

| Caminho | Responsabilidade | Requisitos |
|---|---|---|
| `proxy.ts` | RBAC de rotas, guarda de QA, redirecionamentos por papel | RF-RBAC-01…10 |
| `next.config.ts` | CSP, cabeçalhos, limite de server actions, Turbopack | RNF-SEC-09/10, RNF-OPS-04/05/06 |
| `app/layout.tsx` | Fontes, metadados, `CartProvider`, `lang="pt"` | RNF-DS-02, RNF-SEO, RNF-A11Y-01 |
| `app/globals.css` | Tokens do design system, foco, movimento reduzido | RNF-DS-01/03/04, RNF-A11Y-08/09 |
| `app/page.tsx` | Landing page e três perfis | RF-SITE-01 |
| `app/error.tsx` | Limite de erro de rota | RF-SITE-04 |
| `app/global-error.tsx` | Limite de erro global | RF-SITE-05 |
| `app/not-found.tsx` | 404 | RF-SITE-03 |
| `app/legal/layout.tsx` | Moldura comum dos documentos legais | RNF-PRIV-07 |
| `app/legal/terms/page.tsx` | Termos e Condições | RNF-PRIV-07 |
| `app/legal/privacy/page.tsx` | Política de Privacidade, retenção e direitos | RNF-PRIV-07/09 |
| `app/legal/cookies/page.tsx` | Política de Cookies | RNF-PRIV-07 |
| `lib/legal.ts` | Versão dos termos e contactos legais | RNF-PRIV-08 |
| `app/actions/auth.ts` | Login, registo, homologação, logout | RF-AUT, RF-ADM-07/08/09 |
| `app/actions/customer.ts` | Checkout, pagamento, cancelamento, consulta | RF-CHE, RF-PAG, RF-RX, RF-ORD |
| `app/actions/pharmacy.ts` | Inventário, estados, validação de receita | RF-INV, RF-FORD, RF-RX |
| `app/actions/testing.ts` | Personas, simulador, reset, suite QA | RF-QA |
| `app/auth/login/page.tsx` | Portal multi-role e redirect seguro | RF-AUT-01/13 |
| `app/auth/register/page.tsx` | Registo de utente | RF-AUT-05 |
| `app/auth/register-pharmacy/page.tsx` | Credenciamento de farmácia | RF-AUT-06 |
| `app/marketplace/page.tsx` | Catálogo server-side com skeleton | RF-CAT-01/13 |
| `app/marketplace/layout.tsx` | Navbar session-aware | RF-NAV-07/08 |
| `app/marketplace/[productId]/page.tsx` | Detalhe e relacionados | RF-PRO-01/02/07 |
| `app/marketplace/[productId]/ProductDetailClient.tsx` | UI do detalhe e carrinho | RF-PRO-03…09 |
| `components/marketplace/MarketplaceClient.tsx` | Pesquisa, filtros, ordenação, grelha | RF-CAT-02…13 |
| `components/marketplace/ProductCard.tsx` | Cartão uniforme e ação de adicionar | RNF-DS-09/10 |
| `components/marketplace/MarketplaceNavbar.tsx` | Navbar, perfil, logout, tab bar mobile | RF-NAV |
| `components/orders/CustomerOrdersClient.tsx` | Acompanhamento, pagamento, cancelamento | RF-ORD |
| `app/cart/page.tsx` | Carrinho e checkout | RF-CAR, RF-CHE, RF-RX |
| `app/cart/layout.tsx` | Navbar no checkout | RF-NAV-07 |
| `app/cart/success/page.tsx` | Confirmação e dados de pagamento | RF-CHE-17, RF-PAG-09 |
| `app/orders/page.tsx` | Carregamento das encomendas do utente | RF-ORD-01 |
| `app/orders/layout.tsx` | Navbar em pedidos | RF-NAV-07 |
| `app/dashboard/customer/page.tsx` | Resumo, atalhos de moradas e recentes do utente | RF-DCUS |
| `app/dashboard/customer/profile/*` | Edição de perfil e preferências SMS/WhatsApp | V1-011, V1-014 |
| `app/dashboard/customer/addresses/*` | Livro de endereços do utente | V1-012 |
| `app/dashboard/pharmacy/page.tsx` | Carregamento e gate da farmácia | RF-RBAC-03/04/10 |
| `app/dashboard/pharmacy/PharmacyDashboardClient.tsx` | Abas e contadores | RF-INV-01, RF-FORD-01 |
| `app/dashboard/pharmacy/InventoryManager.tsx` | CRUD, pesquisa e paginação | RF-INV |
| `app/dashboard/pharmacy/ProductFormModal.tsx` | Formulário de produto | RF-INV-10 |
| `app/dashboard/pharmacy/OrdersManager.tsx` | Encomendas, receita e transições | RF-FORD |
| `app/dashboard/pharmacy/ComplianceAlertBanner.tsx` | Aviso regulatório expansível | RNF-PRIV-05 |
| `app/dashboard/pharmacy/pending-approval/page.tsx` | Aviso de conta em análise/rejeitada/suspensa | RF-AUT-15, RF-RBAC-04 |
| `app/dashboard/pharmacy/products/page.tsx` | Redirecionamento canónico | RF-INV-01 |
| `app/dashboard/admin/page.tsx` | Gate e shell administrativo | RF-RBAC-02, RF-ADM |
| `app/dashboard/admin/AdminDashboardClient.tsx` | Farmácias, encomendas e indicadores | RF-ADM |
| `app/dashboard/admin/DocumentViewerModal.tsx` | Visualização de documentos | RF-ADM-06 |
| `app/dashboard/admin/RejectionModal.tsx` | Rejeição/suspensão com motivo | RF-ADM-08 |
| `app/testing/page.tsx` | Gate do QA | RF-QA-01 |
| `app/testing/TestingDashboardClient.tsx` | Personas, workflow, suite e inspetor | RF-QA-02…11 |
| `lib/db.ts` | Entidades, seed, dados, stock, estados | RF-DB, RN-01…14 |
| `lib/auth/constants.ts` | Papéis, estados, províncias, cookie | RF-AUT, RF-RBAC |
| `lib/auth/crypto.ts` | PBKDF2, HMAC, JWT | RNF-SEC-01…04 |
| `lib/auth/session.ts` | Cookie e sessão | RF-AUT-10/12 |
| `lib/auth/validators.ts` | Telefone, NIF, senha, registo | RF-AUT-07/08/09 |
| `lib/auth/portal.ts` | Portal por papel | RF-NAV-02 |
| `lib/cart/CartContext.tsx` | Carrinho persistente | RF-CAR |
| `lib/logistics/angolaDelivery.ts` | Zonas e taxas | RF-LOG |
| `lib/payments/angolaPayments.ts` | Métodos e referências | RF-PAG |
| `lib/notifications/orderNotifications.ts` | Templates e registo | RF-NOT |
| `lib/utils/format.ts` | Kz, datas e quantidades | RNF-DS-14/15/16 |
| `lib/utils/cn.ts` | Composição de classes | RNF-MNT-04 |
| `components/ui/*` | Design system | RNF-DS, RNF-A11Y |

---

## 9. Matriz de rastreabilidade resumida

| Módulo | Requisitos | Ações de servidor | Páginas/componentes | Dados |
|---|---|---|---|---|
| Autenticação | RF-AUT | `auth.ts` | `app/auth/*` | `db.user`, `db.pharmacyProfile` |
| RBAC | RF-RBAC | todas as ações | `proxy.ts`, gates | sessão + BD |
| Catálogo | RF-CAT | — | `marketplace/*`, `MarketplaceClient`, `ProductCard` | `db.product.listActiveWithPharmacy` |
| Produto | RF-PRO | — | `[productId]/*` | `findByIdWithPharmacy` |
| Carrinho | RF-CAR | — | `CartContext`, `app/cart/page.tsx` | `localStorage` |
| Checkout | RF-CHE | `placeOrderAction` | `app/cart/page.tsx` | `db.order.create`, `db.product.decrementStock` |
| Pagamentos | RF-PAG | `simulateCustomerPaymentAction` | `CustomerOrdersClient`, `/cart/success` | `paymentDetails` |
| Logística | RF-LOG | `placeOrderAction` | `app/cart/page.tsx` | `calculateDeliveryFee` |
| Receita/MSRM | RF-RX | `placeOrderAction`, `validateOrderPrescriptionAction` | `app/cart/page.tsx`, `OrdersManager` | `prescriptionUrl`, `prescriptionStatus` |
| Encomendas do utente | RF-ORD | `cancelCustomerOrderAction`, `simulateCustomerPaymentAction` | `CustomerOrdersClient` | `db.order.listByCustomer` |
| Painel do utente | RF-DCUS | — | `dashboard/customer/page.tsx` | `listByCustomer` |
| Inventário | RF-INV | `create/update/deleteProductAction` | `InventoryManager`, `ProductFormModal` | `db.product.listByPharmacy` |
| Encomendas da farmácia | RF-FORD | `updateOrderStatusAction`, `validateOrderPrescriptionAction` | `OrdersManager` | `db.order.listByPharmacy` |
| Administração | RF-ADM | `approve/reject/suspendPharmacyAction` | `dashboard/admin/*` | `listAll`, `updateStatus` |
| QA | RF-QA | `app/actions/testing.ts` | `app/testing/*` | snapshot + reset |
| Notificações | RF-NOT | — | — | `notificationsLog` |
| Landing/erros | RF-SITE | — | `app/page.tsx`, `error.tsx`, `not-found.tsx` | — |
| Navegação | RF-NAV | `logoutAction` | `MarketplaceNavbar`, layouts | `getCurrentSession` |
| Dados/seed | RF-DB | `resetSeedDatabase` | — | `lib/db.ts` |

---

## 10. Configuração e operação

### 10.1 Variáveis de ambiente

| Variável | Obrigatória | Efeito |
|---|---|---|
| `JWT_SECRET` | Sim, em produção | Chave HMAC dos tokens de sessão; ausência em produção lança erro |
| `NEXT_PUBLIC_SITE_URL` | Não | `metadataBase` e URLs absolutos; por omissão `https://casafarma.ao` |
| `NODE_ENV` | Fornecida pelo Next | Ativa `secure` no cookie e remove `unsafe-eval`/`ws` da CSP |

### 10.2 Scripts

```bash
npm run dev      # desenvolvimento com Turbopack
npm run build    # build de produção
npm run start    # servidor de produção
npm run lint     # ESLint
npx tsc --noEmit # verificação de tipos
```

### 10.3 Critérios de aceitação globais

- [ ] `npx tsc --noEmit` sem erros.
- [ ] `npm run lint` sem erros.
- [ ] `npm run build` conclui com sucesso.
- [ ] Login funciona nos três perfis.
- [ ] Catálogo mostra apenas farmácias aprovadas.
- [ ] Checkout cria encomenda, baixa stock e gera pagamento.
- [ ] Receita é obrigatória para MSRM e visível na farmácia.
- [ ] Farmácia altera estados apenas nas transições permitidas.
- [ ] Cancelamento repõe stock e reembolsa encomendas pagas.
- [ ] QA inacessível a não-admins (proxy + página + ações).
- [ ] Todas as rotas privadas devolvem redirecionamento real sem sessão.
- [ ] Nenhum ecrã tem overflow horizontal entre 320px e 1440px.
- [ ] Nenhum botão “Adicionar”/“Comprar” transborda o cartão.
- [ ] UI sem emojis, com `lucide-react`, teal `#0B6B63` e neutros claros.
- [ ] Valores em Kz com `formatKz`.
- [ ] Nenhuma alteração de lógica de negócio, props, estado, campos, rotas ou copy foi perdida.

---

## 11. Limitações conhecidas e evolução

| Limitação | Impacto | Evolução recomendada |
|---|---|---|
| Dados apenas em memória | **Resolvido**: PostgreSQL/Prisma com migrações e transações | V1-001 concluído; usar `db:deploy` em produção |
| Pagamentos simulados | Não há liquidação real | Integrar EMIS/Multicaixa via API e webhooks |
| Notificações simuladas | Não há envio real de SMS/WhatsApp | Integrar Unitel/Infobip/Twilio/WhatsApp Cloud API |
| Receita em Data URL | Payload grande e sem retenção duradoura | Object storage com URLs assinados e retenção regulatória |
| Sem testes E2E externos | Regressões visuais não são automatizadas | Adicionar Playwright para fluxos críticos |
| Imagens externas fixas | Dependência de `images.unsplash.com` | Upload de imagem por produto com CDN |
| Sem log de auditoria persistente | **Resolvido**: `audit_logs` + ecrã de consulta/exportação | V1-006 concluído; definir retenção conforme política legal |
| Documentos legais em texto provisório | Conteúdo jurídico por validar | Revisão por jurista e validação MINSA antes do lançamento; atualizar `TERMS_VERSION` |

---

## 12. Glossário

| Termo | Significado |
|---|---|
| **MSRM** | Medicamento Sujeito a Receita Médica |
| **OTC** | Medicamento de venda livre |
| **MINSA** | Ministério da Saúde de Angola |
| **ARMED** | Administração dos Recursos Medicinais e Dentários |
| **OFA** | Ordem dos Farmacêuticos de Angola |
| **RT** | Responsável Técnico (farmacêutico) |
| **DCI** | Denominação Comum Internacional (princípio ativo) |
| **EMIS** | Empresa Interbancária de Serviços (referências Multicaixa) |
| **MCX** | Multicaixa Express |
| **TPA** | Terminal de Pagamento Automático |
| **Kz / AOA** | Kwanza, moeda de Angola |
| **IDOR** | Insecure Direct Object Reference (acesso indevido a recurso alheio) |
| **RBAC** | Controlo de acesso baseado em papéis |
| **RSC** | React Server Component |
