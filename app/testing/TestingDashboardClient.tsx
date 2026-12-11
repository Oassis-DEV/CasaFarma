'use client';

// ==============================================================================
// CasaFarma - Interface Interativa do Painel de Testes & QA (/testing)
// ==============================================================================

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Bug,
  CheckCircle2,
  CircleDot,
  ClipboardList,
  Database,
  ExternalLink,
  FlaskConical,
  LogOut,
  Pill,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Store,
  Users,
  XCircle,
} from 'lucide-react';
import {
  advanceOrderStatusTestAction,
  confirmPaymentTestAction,
  createTestOrderAction,
  getTestingSnapshotAction,
  QaTestResult,
  resetDatabaseTestAction,
  runAutomatedQaSuiteAction,
  setPharmacyStatusTestAction,
  switchPersonaAction,
  TestingSnapshot,
  validatePrescriptionTestAction,
} from '@/app/actions/testing';
import { PharmacyOrderStatus } from '@/lib/db';
import { VerificationStatus } from '@/lib/auth/constants';
import { Alert } from '@/components/ui/Alert';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { OrderStatusBadge } from '@/components/ui/OrderStatusBadge';
import { Select } from '@/components/ui/Select';
import { cn } from '@/lib/utils/cn';
import { formatKz } from '@/lib/utils/format';

interface Props {
  initialSnapshot: TestingSnapshot;
}

type MainTab = 'PERSONAS' | 'WORKFLOW' | 'QA_SUITE' | 'INSPECTOR';
type InspectorSubTab = 'ORDERS' | 'PHARMACIES' | 'PRODUCTS' | 'USERS' | 'NOTIFICATIONS';

interface DerivedPersona {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  tone: BadgeTone;
  portal: string;
  secondaryPortal: string;
  desc: string;
}

function buildPersonasFromSnapshot(snapshot: TestingSnapshot): DerivedPersona[] {
  const pharmacyByUserId = new Map(snapshot.pharmacies.map((p) => [p.userId, p]));

  return snapshot.users.map((user) => {
    if (user.role === 'ADMIN') {
      return {
        id: user.email,
        title: 'Auditor MINSA / Admin',
        subtitle: user.fullName,
        badge: 'ADMIN',
        tone: 'neutral',
        portal: '/dashboard/admin',
        secondaryPortal: '/dashboard/admin/audit',
        desc: 'Homologa, rejeita ou suspende farmácias, inspeciona alvarás/MINSA e audita receitas.',
      };
    }

    if (user.role === 'PHARMACY_OWNER') {
      const pharmacy = pharmacyByUserId.get(user.id);
      const status = pharmacy?.statusVerificacao ?? 'PENDING';
      const tone: BadgeTone =
        status === 'APPROVED'
          ? 'info'
          : status === 'REJECTED' || status === 'SUSPENDED'
            ? 'danger'
            : 'warning';
      const portal =
        status === 'APPROVED' ? '/dashboard/pharmacy' : '/dashboard/pharmacy/pending-approval';

      return {
        id: user.email,
        title: pharmacy ? `${pharmacy.tradeName} (${pharmacy.municipality})` : 'Farmácia sem perfil',
        subtitle: `${user.fullName} • ${pharmacy?.carteiraProfissional ?? 'OFA'}`,
        badge: status,
        tone,
        portal,
        secondaryPortal: '/dashboard/pharmacy',
        desc:
          status === 'APPROVED'
            ? 'Inventário ativo, pedidos recebidos, validação de receitas OFA e gestão de stock.'
            : status === 'REJECTED'
              ? `Perfil indeferido (${pharmacy?.rejectionReason || 'sem parecer'}); bloqueia operação comercial.`
              : 'Testa bloqueio regulatório do proxy RBAC enquanto a conta aguarda homologação.',
      };
    }

    return {
      id: user.email,
      title: 'Utente / consumidor',
      subtitle: user.fullName,
      badge: 'CUSTOMER',
      tone: 'brand',
      portal: '/marketplace',
      secondaryPortal: '/orders',
      desc: 'Pesquisa medicamentos, gere endereços, envia receitas e acompanha pedidos.',
    };
  });
}

function buildRoutesFromSnapshot(snapshot: TestingSnapshot) {
  const firstActiveProduct = snapshot.products.find((p) => p.isActive);
  const firstApprovedPharmacy = snapshot.pharmacies.find(
    (p) => p.statusVerificacao === 'APPROVED'
  );

  return [
    { label: 'Landing page', path: '/', role: 'Público' },
    { label: 'Catálogo marketplace', path: '/marketplace', role: 'Público' },
    ...(firstActiveProduct
      ? [
          {
            label: `Detalhe (${firstActiveProduct.name})`,
            path: `/marketplace/${firstActiveProduct.id}`,
            role: 'Público',
          },
        ]
      : []),
    ...(firstApprovedPharmacy
      ? [
          {
            label: `Página (${firstApprovedPharmacy.tradeName})`,
            path: `/pharmacies/${firstApprovedPharmacy.id}`,
            role: 'Público',
          },
        ]
      : []),
    { label: 'Carrinho & checkout', path: '/cart', role: 'Utente' },
    { label: 'Meus pedidos (tracking)', path: '/orders', role: 'CUSTOMER' },
    { label: 'Painel do utente', path: '/dashboard/customer', role: 'CUSTOMER' },
    { label: 'Livro de endereços', path: '/dashboard/customer/addresses', role: 'CUSTOMER' },
    { label: 'Painel da farmácia', path: '/dashboard/pharmacy', role: 'PHARMACY (APPROVED)' },
    {
      label: 'Aviso conta em análise',
      path: '/dashboard/pharmacy/pending-approval',
      role: 'PHARMACY (PENDING)',
    },
    { label: 'Painel Admin MINSA', path: '/dashboard/admin', role: 'ADMIN' },
    { label: 'Login multi-role', path: '/auth/login', role: 'Visitante' },
    { label: 'Registo utente', path: '/auth/register', role: 'Visitante' },
    { label: 'Credenciar farmácia', path: '/auth/register-pharmacy', role: 'Visitante' },
  ];
}

const MAIN_TABS: { id: MainTab; label: string; Icon: React.ElementType }[] = [
  { id: 'PERSONAS', label: 'Troca de papéis & rotas', Icon: Users },
  { id: 'WORKFLOW', label: 'Simulador E2E', Icon: FlaskConical },
  { id: 'QA_SUITE', label: 'Suite de testes', Icon: Bug },
  { id: 'INSPECTOR', label: 'Inspetor de BD & logs', Icon: Database },
];

const ORDER_STATUSES: PharmacyOrderStatus[] = [
  'PENDING',
  'PREPARING',
  'READY_FOR_DELIVERY',
  'COMPLETED',
  'CANCELLED',
];

export default function TestingDashboardClient({ initialSnapshot }: Props) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<TestingSnapshot>(initialSnapshot);
  const [activeTab, setActiveTab] = useState<MainTab>('PERSONAS');
  const [inspectorTab, setInspectorTab] = useState<InspectorSubTab>('ORDERS');

  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Estado do gerador de pedidos de teste
  const [orderMode, setOrderMode] = useState<'OTC' | 'PRESCRIPTION'>('PRESCRIPTION');
  const [orderPayment, setOrderPayment] = useState<string>('MULTICAIXA_EXPRESS');
  const [orderMunicipality, setOrderMunicipality] = useState<string>(
    initialSnapshot.deliveryZones[0]?.municipalities[0] ?? 'Talatona'
  );
  const [orderDeliveryType, setOrderDeliveryType] = useState<'HOME_DELIVERY' | 'STORE_PICKUP'>(
    'HOME_DELIVERY'
  );

  // Resultados da Suite Automatizada QA
  const [qaResults, setQaResults] = useState<QaTestResult[] | null>(null);

  const personas = buildPersonasFromSnapshot(snapshot);
  const allRoutes = buildRoutesFromSnapshot(snapshot);

  const handleRefresh = async () => {
    setLoadingKey('refresh');
    try {
      const fresh = await getTestingSnapshotAction();
      setSnapshot(fresh);
      setBanner({ type: 'success', text: 'Estado da base de dados e sessão atualizado.' });
    } finally {
      setLoadingKey(null);
    }
  };

  const handleResetDb = async () => {
    setLoadingKey('reset-db');
    try {
      const res = await resetDatabaseTestAction();
      setSnapshot(res.snapshot);
      setQaResults(null);
      setBanner({ type: 'success', text: res.message });
      router.refresh();
    } finally {
      setLoadingKey(null);
    }
  };

  const handleSwitchPersona = async (identifier: string, openPortalAfter = false) => {
    setLoadingKey(`persona-${identifier}`);
    setBanner(null);
    try {
      const res = await switchPersonaAction(identifier);
      setSnapshot(res.snapshot);
      setBanner({ type: res.success ? 'success' : 'error', text: res.message });

      // O Centro de QA é exclusivo de administradores. Ao assumir outro perfil
      // (ou terminar sessão) seguimos diretamente para o portal recomendado,
      // pois a sessão deixou de ter acesso a /testing.
      const nextRole = res.snapshot.session?.role;
      if (res.success && (openPortalAfter || nextRole !== 'ADMIN')) {
        router.push(res.recommendedPortal);
        return;
      }

      router.refresh();
    } finally {
      setLoadingKey(null);
    }
  };

  const handleCreateTestOrder = async () => {
    setLoadingKey('create-order');
    setBanner(null);
    try {
      const res = await createTestOrderAction({
        mode: orderMode,
        paymentMethod: orderPayment,
        province: 'Luanda',
        municipality: orderMunicipality,
        deliveryType: orderDeliveryType,
      });
      setSnapshot(res.snapshot);
      setBanner({ type: res.success ? 'success' : 'error', text: res.message });
      router.refresh();
    } finally {
      setLoadingKey(null);
    }
  };

  const handleOrderStatus = async (orderId: string, status: PharmacyOrderStatus) => {
    setLoadingKey(`ord-${orderId}-${status}`);
    try {
      const res = await advanceOrderStatusTestAction(orderId, status);
      setSnapshot(res.snapshot);
      setBanner({ type: res.success ? 'success' : 'error', text: res.message });
      router.refresh();
    } finally {
      setLoadingKey(null);
    }
  };

  const handleValidateRx = async (orderId: string, decision: 'APPROVED' | 'REJECTED') => {
    setLoadingKey(`rx-${orderId}-${decision}`);
    try {
      const res = await validatePrescriptionTestAction(orderId, decision);
      setSnapshot(res.snapshot);
      setBanner({ type: res.success ? 'success' : 'error', text: res.message });
      router.refresh();
    } finally {
      setLoadingKey(null);
    }
  };

  const handleConfirmPay = async (orderId: string) => {
    setLoadingKey(`pay-${orderId}`);
    try {
      const res = await confirmPaymentTestAction(orderId);
      setSnapshot(res.snapshot);
      setBanner({ type: res.success ? 'success' : 'error', text: res.message });
      router.refresh();
    } finally {
      setLoadingKey(null);
    }
  };

  const handlePharmacyStatus = async (pharmacyId: string, status: VerificationStatus) => {
    setLoadingKey(`pharm-${pharmacyId}-${status}`);
    try {
      const res = await setPharmacyStatusTestAction(pharmacyId, status);
      setSnapshot(res.snapshot);
      setBanner({ type: res.success ? 'success' : 'error', text: res.message });
      router.refresh();
    } finally {
      setLoadingKey(null);
    }
  };

  const handleRunQaSuite = async () => {
    setLoadingKey('qa-suite');
    setBanner(null);
    try {
      const res = await runAutomatedQaSuiteAction();
      setQaResults(res.results);
      setSnapshot(res.snapshot);
      const passedCount = res.results.filter((r) => r.passed).length;
      setBanner({
        type: passedCount === res.results.length ? 'success' : 'error',
        text: `Suite QA concluída: ${passedCount}/${res.results.length} verificações passaram.`,
      });
    } finally {
      setLoadingKey(null);
    }
  };

  // Agregar todas as notificações de todas as encomendas
  const allNotifications = snapshot.orders.flatMap((o) => o.notificationsLog || []);

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      {/* Header do Centro de Testes */}
      <header className="sticky top-0 z-30 border-b border-border bg-ink text-surface">
        <div className="mx-auto flex w-full max-w-[1200px] flex-col justify-between gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              aria-label="CasaFarma — início"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-brand text-base font-bold text-surface"
            >
              CF
            </Link>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-sm font-bold tracking-tight text-surface sm:text-base">
                  CasaFarma QA &amp; Testing Control Center
                </h1>
                <Badge
                  tone="brand"
                  size="sm"
                  className="border-brand/30 bg-brand/20 text-brand-tint"
                >
                  Ambiente interativo
                </Badge>
              </div>
              <p className="text-xs text-surface/60">
                Troca instantânea de sessão, simulador de encomendas/receitas, testes automatizados
                e inspetor de BD.
              </p>
            </div>
          </div>

          {/* Barra de Sessão Atual & Controles Globais */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex min-h-9 items-center gap-2 rounded-md border border-surface/20 bg-surface/10 px-3 text-xs">
              <span
                className={cn(
                  'h-2 w-2 rounded-sm',
                  snapshot.session ? 'bg-success' : 'bg-surface/40'
                )}
              />
              {snapshot.session ? (
                <span>
                  Sessão: <strong className="text-brand-tint">{snapshot.session.role}</strong> (
                  {snapshot.session.email})
                </span>
              ) : (
                <span className="text-surface/60">Sem sessão ativa (visitante)</span>
              )}
            </div>

            {snapshot.session && (
              <Button
                variant="secondary"
                onClick={() => handleSwitchPersona('LOGOUT')}
                disabled={loadingKey !== null}
                className="gap-1.5 border-surface/20 bg-surface/10 px-3 text-sm text-surface hover:bg-surface/20"
              >
                <LogOut size={15} aria-hidden />
                Terminar sessão
              </Button>
            )}

            <Button
              variant="secondary"
              onClick={handleRefresh}
              disabled={loadingKey !== null}
              className="gap-1.5 border-surface/20 bg-surface/10 px-3 text-sm text-surface hover:bg-surface/20"
            >
              <RefreshCw size={15} aria-hidden />
              {loadingKey === 'refresh' ? 'A atualizar…' : 'Atualizar'}
            </Button>

            <Button
              variant="danger"
              onClick={handleResetDb}
              disabled={loadingKey !== null}
              className="gap-1.5 px-3 text-sm"
            >
              <RotateCcw size={15} aria-hidden />
              {loadingKey === 'reset-db' ? 'A restaurar…' : 'Reset seed DB'}
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1200px] flex-1 space-y-6 px-4 py-6 pb-24 sm:px-6 lg:px-8">
        {/* Feedback Banner */}
        {banner && (
          <Alert
            tone={banner.type === 'success' ? 'success' : 'danger'}
            icon={
              banner.type === 'success' ? (
                <CheckCircle2 size={18} aria-hidden />
              ) : (
                <AlertTriangle size={18} aria-hidden />
              )
            }
            className="items-start"
          >
            <div className="flex items-start justify-between gap-3">
              <span>{banner.text}</span>
              <button
                type="button"
                onClick={() => setBanner(null)}
                aria-label="Fechar mensagem"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-current hover:bg-surface-raised/60"
              >
                <XCircle size={16} aria-hidden />
              </button>
            </div>
          </Alert>
        )}

        {/* KPIs em Tempo Real do Sistema */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Card className="p-4">
            <span className="block text-xs font-medium uppercase text-text-muted">
              Utilizadores
            </span>
            <span className="text-2xl font-bold tabular-nums text-ink">
              {snapshot.users.length}
            </span>
          </Card>
          <Card className="p-4">
            <span className="block text-xs font-medium uppercase text-text-muted">Farmácias</span>
            <span className="text-2xl font-bold tabular-nums text-ink">
              {snapshot.pharmacies.length}
            </span>
            <span className="block text-xs font-medium text-warning">
              {snapshot.pharmacies.filter((p) => p.statusVerificacao === 'PENDING').length}{' '}
              pendentes
            </span>
          </Card>
          <Card className="p-4">
            <span className="block text-xs font-medium uppercase text-text-muted">
              Medicamentos
            </span>
            <span className="text-2xl font-bold tabular-nums text-ink">
              {snapshot.products.length}
            </span>
            <span className="block text-xs font-medium text-brand">
              {snapshot.products.reduce((acc, p) => acc + p.stock, 0)} un. em stock
            </span>
          </Card>
          <Card className="p-4">
            <span className="block text-xs font-medium uppercase text-text-muted">Encomendas</span>
            <span className="text-2xl font-bold tabular-nums text-ink">
              {snapshot.orders.length}
            </span>
            <span className="block text-xs font-medium text-info">
              {snapshot.orders.filter((o) => o.status === 'PENDING').length} pendentes
            </span>
          </Card>
          <Card className="col-span-2 p-4 sm:col-span-1">
            <span className="block text-xs font-medium uppercase text-text-muted">
              Notificações
            </span>
            <span className="text-2xl font-bold tabular-nums text-ink">
              {allNotifications.length}
            </span>
            <span className="block text-xs text-text-muted">SMS &amp; WhatsApp</span>
          </Card>
        </div>

        {/* Navegação de Abas Principais */}
        <div
          role="tablist"
          aria-label="Secções do painel de testes"
          className="flex flex-wrap gap-1.5 rounded-lg border border-border bg-surface-raised p-1.5"
        >
          {MAIN_TABS.map((t) => {
            const Icon = t.Icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(t.id)}
                className={cn(
                  'inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition-colors',
                  active
                    ? 'bg-ink text-surface'
                    : 'text-text-secondary hover:bg-surface-alt hover:text-ink'
                )}
              >
                <Icon size={15} aria-hidden />
                <span className="whitespace-nowrap">{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* ===================================================================== */}
        {/* ABA 1: ROLE SWITCHER & PORTAIS                                        */}
        {/* ===================================================================== */}
        {activeTab === 'PERSONAS' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {personas.map((p) => {
                const isActive = snapshot.session?.email === p.id;

                return (
                  <Card
                    key={p.id}
                    className={cn(
                      'flex flex-col justify-between gap-4 border-2 p-5',
                      isActive ? 'border-brand' : 'border-border'
                    )}
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge tone={p.tone} size="sm" icon={<CircleDot size={12} aria-hidden />}>
                          {p.badge}
                        </Badge>
                        {isActive && (
                          <Badge tone="brand" size="sm" icon={<CheckCircle2 size={12} aria-hidden />}>
                            Sessão ativa
                          </Badge>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-ink">{p.title}</h3>
                      <p className="text-xs font-semibold text-text-secondary">{p.subtitle}</p>
                      <p className="font-mono text-xs text-text-muted">{p.id}</p>
                      <p className="text-sm leading-relaxed text-text-muted">{p.desc}</p>
                    </div>

                    <div className="flex flex-col gap-2 border-t border-border pt-2 sm:flex-row">
                      <Button
                        onClick={() => handleSwitchPersona(p.id, false)}
                        disabled={loadingKey !== null}
                        className="flex-1 px-3 text-sm"
                      >
                        {loadingKey === `persona-${p.id}` ? 'A trocar…' : 'Ativar sessão'}
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() => handleSwitchPersona(p.id, true)}
                        disabled={loadingKey !== null}
                        className="gap-1 px-3 text-sm"
                      >
                        Ativar &amp; abrir
                        <ArrowUpRight size={14} aria-hidden />
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>

            {/* Mapa Completo de Rotas da Aplicação */}
            <Card className="space-y-4 p-5 sm:p-6">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-ink">
                  Acesso direto a todas as rotas (teste de RBAC &amp; UI)
                </h2>
                <p className="mt-0.5 text-sm text-text-muted">
                  Teste redirecionamentos do proxy RBAC clicando em rotas restritas com diferentes
                  sessões ativas.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {allRoutes.map((r) => (
                  <Link
                    key={r.path}
                    href={r.path}
                    className="group flex items-center justify-between gap-2 rounded-lg border border-border bg-surface-alt p-3 transition-colors hover:border-brand hover:bg-brand-tint"
                  >
                    <div className="min-w-0">
                      <span className="block truncate text-xs font-bold text-ink group-hover:text-brand">
                        {r.label}
                      </span>
                      <span className="block truncate font-mono text-xs text-text-muted">
                        {r.path}
                      </span>
                    </div>
                    <Badge tone="neutral" size="sm" className="shrink-0">
                      {r.role}
                    </Badge>
                  </Link>
                ))}
              </div>
            </Card>
          </div>
        )}

        {/* ===================================================================== */}
        {/* ABA 2: SIMULADOR E2E DE ENCOMENDAS & MODERAÇÃO                        */}
        {/* ===================================================================== */}
        {activeTab === 'WORKFLOW' && (
          <div className="space-y-6">
            {/* Gerador de Encomenda de Teste */}
            <Card className="space-y-4 p-5 sm:p-6">
              <div className="border-b border-border pb-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-ink">
                  Gerador transacional de encomenda (simula checkout real)
                </h2>
                <p className="mt-0.5 text-sm text-text-muted">
                  Cria uma encomenda real do utente para a Farmácia Central, deduz stock, gera
                  referência EMIS e dispara SMS/WhatsApp.
                </p>
              </div>

              <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <Select
                  label="Tipo de medicamento"
                  value={orderMode}
                  onChange={(e) => setOrderMode(e.target.value as 'OTC' | 'PRESCRIPTION')}
                >
                  <option value="PRESCRIPTION">Com receita (Coartem MSRM)</option>
                  <option value="OTC">Venda livre (Paracetamol OTC)</option>
                </Select>

                <Select
                  label="Pagamento (Angola)"
                  value={orderPayment}
                  onChange={(e) => setOrderPayment(e.target.value)}
                >
                  <option value="MULTICAIXA_EXPRESS">Multicaixa Express</option>
                  <option value="MULTICAIXA_REFERENCE">Referência EMIS</option>
                  <option value="CASH_ON_DELIVERY">Dinheiro (contra-entrega)</option>
                  <option value="POS_ON_DELIVERY">TPA móvel</option>
                </Select>

                <Select
                  label="Zona (Luanda)"
                  value={orderMunicipality}
                  onChange={(e) => setOrderMunicipality(e.target.value)}
                >
                  {snapshot.deliveryZones.length > 0 ? (
                    snapshot.deliveryZones.map((zone) => {
                      const mun = zone.municipalities[0] ?? zone.name;
                      return (
                        <option key={zone.id} value={mun}>
                          {zone.name} ({formatKz(zone.baseFeeAOA)})
                        </option>
                      );
                    })
                  ) : (
                    <option value="Luanda">Luanda</option>
                  )}
                </Select>

                <Select
                  label="Logística"
                  value={orderDeliveryType}
                  onChange={(e) =>
                    setOrderDeliveryType(e.target.value as 'HOME_DELIVERY' | 'STORE_PICKUP')
                  }
                >
                  <option value="HOME_DELIVERY">Entrega ao domicílio</option>
                  <option value="STORE_PICKUP">Click &amp; collect (grátis)</option>
                </Select>

                <Button
                  onClick={handleCreateTestOrder}
                  disabled={loadingKey !== null}
                  className="gap-1.5"
                >
                  <ShoppingBag size={16} aria-hidden />
                  {loadingKey === 'create-order' ? 'A criar…' : 'Criar pedido real'}
                </Button>
              </div>
            </Card>

            {/* Controle Direto do Ciclo de Vida dos Pedidos */}
            <Card className="space-y-4 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold uppercase tracking-wider text-ink">
                  Controlador de ciclo de vida dos pedidos ({snapshot.orders.length})
                </h2>
                <Link
                  href="/orders"
                  className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand hover:underline"
                >
                  Ver como utente (/orders)
                  <ExternalLink size={13} aria-hidden />
                </Link>
              </div>

              <div className="space-y-3">
                {snapshot.orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="space-y-3 rounded-lg border border-border bg-surface-alt/70 p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-ink">
                          #{ord.orderNumber}
                        </span>
                        <OrderStatusBadge status={ord.status} size="sm" />
                        {ord.requiresPrescription && (
                          <Badge
                            tone={
                              ord.prescriptionStatus === 'APPROVED'
                                ? 'brand'
                                : ord.prescriptionStatus === 'REJECTED'
                                  ? 'danger'
                                  : 'warning'
                            }
                            size="sm"
                          >
                            Receita: {ord.prescriptionStatus || 'PENDING_VALIDATION'}
                          </Badge>
                        )}
                        <Badge tone={ord.paymentDetails?.isPaid ? 'success' : 'neutral'} size="sm">
                          {ord.paymentMethod} • {ord.paymentDetails?.isPaid ? 'Pago' : 'Pendente'}
                        </Badge>
                      </div>

                      <span className="font-bold tabular-nums text-ink">
                        {formatKz(ord.totalAmount)}
                      </span>
                    </div>

                    <div className="text-xs text-text-secondary">
                      Itens: {ord.items.map((i) => `${i.productName} (x${i.quantity})`).join(', ')} •{' '}
                      <strong className="text-ink">
                        {ord.pharmacy?.tradeName || ord.pharmacyId}
                      </strong>
                    </div>

                    {/* Botões Rápidos de Simulação */}
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-2">
                      {!ord.paymentDetails?.isPaid && ord.status !== 'CANCELLED' && (
                        <Button
                          onClick={() => handleConfirmPay(ord.id)}
                          disabled={loadingKey !== null}
                          className="px-3 text-sm"
                        >
                          <CheckCircle2 size={14} aria-hidden />
                          Confirmar pagamento
                        </Button>
                      )}

                      {ord.requiresPrescription &&
                        ord.prescriptionStatus !== 'APPROVED' &&
                        ord.status !== 'CANCELLED' && (
                          <Button
                            onClick={() => handleValidateRx(ord.id, 'APPROVED')}
                            disabled={loadingKey !== null}
                            className="px-3 text-sm"
                          >
                            <ShieldCheck size={14} aria-hidden />
                            Aprovar receita (RT)
                          </Button>
                        )}

                      {ord.requiresPrescription &&
                        ord.prescriptionStatus === 'PENDING_VALIDATION' &&
                        ord.status !== 'CANCELLED' && (
                          <Button
                            variant="secondary"
                            onClick={() => handleValidateRx(ord.id, 'REJECTED')}
                            disabled={loadingKey !== null}
                            className="gap-1 border-danger/30 px-3 text-sm text-danger hover:bg-danger-tint"
                          >
                            <XCircle size={14} aria-hidden />
                            Recusar receita
                          </Button>
                        )}

                      {ORDER_STATUSES.map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={ord.status === st || loadingKey !== null}
                          onClick={() => handleOrderStatus(ord.id, st)}
                          className={cn(
                            'inline-flex min-h-9 items-center rounded-md border px-2.5 text-xs font-medium transition-colors',
                            ord.status === st
                              ? 'cursor-default border-ink bg-ink text-surface'
                              : st === 'CANCELLED'
                                ? 'border-danger/30 bg-surface-raised text-danger hover:bg-danger-tint'
                                : 'border-border-strong bg-surface-raised text-text-secondary hover:bg-surface-alt'
                          )}
                        >
                          {st === 'CANCELLED' ? 'Cancelar (+stock)' : st}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Controlador de Estado de Verificação das Farmácias */}
            <Card className="space-y-4 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold uppercase tracking-wider text-ink">
                  Controlador de homologação MINSA (RBAC &amp; catálogo)
                </h2>
                <Link
                  href="/dashboard/admin"
                  className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-info hover:underline"
                >
                  Ver no painel admin
                  <ExternalLink size={13} aria-hidden />
                </Link>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {snapshot.pharmacies.map((pharm) => (
                  <div
                    key={pharm.id}
                    className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-surface-alt p-4 text-xs"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-sm font-bold text-ink">
                          <Store size={14} className="text-brand" aria-hidden />
                          {pharm.tradeName}
                        </span>
                        <Badge
                          tone={
                            pharm.statusVerificacao === 'APPROVED'
                              ? 'brand'
                              : pharm.statusVerificacao === 'PENDING'
                                ? 'warning'
                                : 'danger'
                          }
                          size="sm"
                        >
                          {pharm.statusVerificacao}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-text-muted">
                        {pharm.contactEmail} • {pharm.municipality}, {pharm.province}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {(
                        ['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'] as VerificationStatus[]
                      ).map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={pharm.statusVerificacao === st || loadingKey !== null}
                          onClick={() => handlePharmacyStatus(pharm.id, st)}
                          className={cn(
                            'inline-flex min-h-9 items-center rounded-md border px-2.5 text-xs font-medium transition-colors',
                            pharm.statusVerificacao === st
                              ? 'cursor-default border-ink bg-ink text-surface'
                              : 'border-border-strong bg-surface-raised text-text-secondary hover:bg-surface-alt'
                          )}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}

        {/* ===================================================================== */}
        {/* ABA 3: SUITE DE TESTES AUTOMATIZADOS                                  */}
        {/* ===================================================================== */}
        {activeTab === 'QA_SUITE' && (
          <Card className="space-y-5 p-5 sm:p-6">
            <div className="flex flex-col items-start justify-between gap-4 border-b border-border pb-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-bold text-ink">
                  Suite de verificação automatizada (backend, segurança &amp; transações)
                </h2>
                <p className="mt-0.5 text-sm text-text-muted">
                  Executa verificações reais no servidor sobre criptografia, tokens, validadores
                  angolanos, logística, EMIS e integridade de stock.
                </p>
              </div>
              <Button
                onClick={handleRunQaSuite}
                disabled={loadingKey !== null}
                className="shrink-0 gap-1.5"
              >
                <Play size={16} aria-hidden />
                {loadingKey === 'qa-suite'
                  ? 'A executar testes…'
                  : 'Executar todos os testes QA'}
              </Button>
            </div>

            {!qaResults ? (
              <div className="space-y-2 py-12 text-center text-sm text-text-muted">
                <FlaskConical size={40} className="mx-auto text-border-strong" aria-hidden />
                <p>
                  Clique em <strong className="text-ink">&quot;Executar todos os testes QA&quot;</strong>{' '}
                  para validar todos os módulos críticos.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-ink p-4 text-sm text-surface">
                  <span>
                    Resultado:{' '}
                    <strong className="text-brand-tint">
                      {qaResults.filter((r) => r.passed).length} PASS
                    </strong>{' '}
                    /{' '}
                    <strong className={qaResults.some((r) => !r.passed) ? 'text-danger' : 'text-surface/60'}>
                      {qaResults.filter((r) => !r.passed).length} FAIL
                    </strong>
                  </span>
                  <span className="font-mono text-surface/60">
                    Tempo total: {qaResults.reduce((acc, r) => acc + r.durationMs, 0)} ms
                  </span>
                </div>

                <div className="divide-y divide-border overflow-hidden rounded-lg border border-border">
                  {qaResults.map((res) => (
                    <div
                      key={res.id}
                      className="flex flex-col justify-between gap-2 bg-surface-raised p-4 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            tone={res.passed ? 'success' : 'danger'}
                            size="sm"
                            icon={
                              res.passed ? (
                                <CheckCircle2 size={12} aria-hidden />
                              ) : (
                                <XCircle size={12} aria-hidden />
                              )
                            }
                          >
                            {res.passed ? 'PASS' : 'FAIL'}
                          </Badge>
                          <span className="text-xs font-bold uppercase text-text-muted">
                            {res.category}
                          </span>
                          <span className="text-sm font-bold text-ink">{res.name}</span>
                        </div>
                        <p className="pl-1 text-sm text-text-secondary">{res.detail}</p>
                      </div>
                      <span className="shrink-0 font-mono text-xs text-text-muted">
                        {res.durationMs} ms
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>
        )}

        {/* ===================================================================== */}
        {/* ABA 4: INSPETOR DA BASE DE DADOS & LOGS DE NOTIFICAÇÕES               */}
        {/* ===================================================================== */}
        {activeTab === 'INSPECTOR' && (
          <Card className="overflow-hidden p-0">
            <div className="flex flex-wrap gap-2 border-b border-border bg-surface-alt p-4">
              {(
                [
                  { id: 'ORDERS', label: 'Encomendas', count: snapshot.orders.length, Icon: ClipboardList },
                  { id: 'PRODUCTS', label: 'Medicamentos & stock', count: snapshot.products.length, Icon: Pill },
                  { id: 'PHARMACIES', label: 'Farmácias', count: snapshot.pharmacies.length, Icon: Store },
                  { id: 'USERS', label: 'Utilizadores', count: snapshot.users.length, Icon: Users },
                  { id: 'NOTIFICATIONS', label: 'Log SMS/WhatsApp', count: allNotifications.length, Icon: Bell },
                ] as {
                  id: InspectorSubTab;
                  label: string;
                  count: number;
                  Icon: React.ElementType;
                }[]
              ).map((sub) => {
                const Icon = sub.Icon;
                const active = inspectorTab === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setInspectorTab(sub.id)}
                    className={cn(
                      'inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors',
                      active
                        ? 'bg-brand text-surface'
                        : 'border border-border bg-surface-raised text-text-secondary hover:bg-surface-alt'
                    )}
                  >
                    <Icon size={14} aria-hidden />
                    {sub.label} ({sub.count})
                  </button>
                );
              })}
            </div>

            <div className="overflow-x-auto p-4">
              {inspectorTab === 'PRODUCTS' && (
                <table className="min-w-full divide-y divide-border text-left text-sm">
                  <thead className="bg-surface-alt text-xs font-bold uppercase text-text-muted">
                    <tr>
                      <th className="px-3 py-2.5">ID</th>
                      <th className="px-3 py-2.5">Medicamento</th>
                      <th className="px-3 py-2.5">DCI</th>
                      <th className="px-3 py-2.5">Preço (AOA)</th>
                      <th className="px-3 py-2.5">Stock atual</th>
                      <th className="px-3 py-2.5">Receita</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {snapshot.products.map((prod) => (
                      <tr key={prod.id}>
                        <td className="px-3 py-2.5 font-mono text-text-muted">{prod.id}</td>
                        <td className="px-3 py-2.5 font-bold text-ink">{prod.name}</td>
                        <td className="px-3 py-2.5 text-text-secondary">{prod.activeIngredient}</td>
                        <td className="px-3 py-2.5 font-bold">{formatKz(prod.price)}</td>
                        <td className="px-3 py-2.5">
                          <Badge
                            tone={
                              prod.stock <= 5 ? 'danger' : prod.stock < 15 ? 'warning' : 'brand'
                            }
                            size="sm"
                          >
                            {prod.stock} un.
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5">
                          {prod.requiresPrescription ? 'MSRM' : 'OTC'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {inspectorTab === 'ORDERS' && (
                <table className="min-w-full divide-y divide-border text-left text-sm">
                  <thead className="bg-surface-alt text-xs font-bold uppercase text-text-muted">
                    <tr>
                      <th className="px-3 py-2.5">Pedido</th>
                      <th className="px-3 py-2.5">Utente</th>
                      <th className="px-3 py-2.5">Estado</th>
                      <th className="px-3 py-2.5">Receita</th>
                      <th className="px-3 py-2.5">Pagamento</th>
                      <th className="px-3 py-2.5">Total (AOA)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {snapshot.orders.map((ord) => (
                      <tr key={ord.id}>
                        <td className="px-3 py-2.5 font-mono font-bold text-ink">
                          #{ord.orderNumber}
                        </td>
                        <td className="px-3 py-2.5">{ord.customerName}</td>
                        <td className="px-3 py-2.5">
                          <OrderStatusBadge status={ord.status} size="sm" />
                        </td>
                        <td className="px-3 py-2.5">
                          {ord.requiresPrescription
                            ? ord.prescriptionStatus || 'PENDING'
                            : 'OTC'}
                        </td>
                        <td className="px-3 py-2.5">
                          {ord.paymentMethod} ({ord.paymentDetails?.isPaid ? 'Pago' : 'Pendente'})
                        </td>
                        <td className="px-3 py-2.5 font-bold">{formatKz(ord.totalAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {inspectorTab === 'PHARMACIES' && (
                <table className="min-w-full divide-y divide-border text-left text-sm">
                  <thead className="bg-surface-alt text-xs font-bold uppercase text-text-muted">
                    <tr>
                      <th className="px-3 py-2.5">Farmácia</th>
                      <th className="px-3 py-2.5">NIF</th>
                      <th className="px-3 py-2.5">Licença MINSA</th>
                      <th className="px-3 py-2.5">Local</th>
                      <th className="px-3 py-2.5">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {snapshot.pharmacies.map((ph) => (
                      <tr key={ph.id}>
                        <td className="px-3 py-2.5 font-bold text-ink">{ph.tradeName}</td>
                        <td className="px-3 py-2.5 font-mono">{ph.nif}</td>
                        <td className="px-3 py-2.5 font-mono">{ph.licencaMinsaNumber}</td>
                        <td className="px-3 py-2.5">
                          {ph.municipality}, {ph.province}
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge
                            tone={
                              ph.statusVerificacao === 'APPROVED'
                                ? 'brand'
                                : ph.statusVerificacao === 'PENDING'
                                  ? 'warning'
                                  : 'danger'
                            }
                            size="sm"
                          >
                            {ph.statusVerificacao}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {inspectorTab === 'USERS' && (
                <table className="min-w-full divide-y divide-border text-left text-sm">
                  <thead className="bg-surface-alt text-xs font-bold uppercase text-text-muted">
                    <tr>
                      <th className="px-3 py-2.5">Nome</th>
                      <th className="px-3 py-2.5">E-mail</th>
                      <th className="px-3 py-2.5">Telefone</th>
                      <th className="px-3 py-2.5">Papel (RBAC)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {snapshot.users.map((u) => (
                      <tr key={u.id}>
                        <td className="px-3 py-2.5 font-bold text-ink">{u.fullName}</td>
                        <td className="px-3 py-2.5 font-mono">{u.email}</td>
                        <td className="px-3 py-2.5 font-mono">{u.phone}</td>
                        <td className="px-3 py-2.5 font-bold">{u.role}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {inspectorTab === 'NOTIFICATIONS' && (
                <div className="space-y-2">
                  {allNotifications.length === 0 ? (
                    <div className="py-8 text-center text-sm text-text-muted">
                      Ainda não foram disparadas notificações. Crie ou avance um pedido na aba 2
                      para gerar SMS e WhatsApp.
                    </div>
                  ) : (
                    allNotifications.map((n) => (
                      <div
                        key={n.id}
                        className={cn(
                          'space-y-1 rounded-md border p-3 text-xs',
                          n.channel === 'WHATSAPP'
                            ? 'border-brand/30 bg-brand-tint'
                            : 'border-info/30 bg-info/10'
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-bold">
                          <span className="flex items-center gap-1.5">
                            <Bell size={12} aria-hidden />
                            {n.channel === 'WHATSAPP' ? 'WhatsApp' : 'SMS'} • Pedido #
                            {n.orderNumber} ({n.event})
                          </span>
                          <span className="font-mono text-text-muted">{n.recipientPhone}</span>
                        </div>
                        <p className="whitespace-pre-line font-mono text-xs text-ink">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </Card>
        )}
      </main>
    </div>
  );
}
