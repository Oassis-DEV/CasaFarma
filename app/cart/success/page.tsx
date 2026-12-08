// ==============================================================================
// CasaFarma - Página de Confirmação de Encomenda & Pagamento em Angola
// ==============================================================================

import Link from 'next/link';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { CheckCircle2, PackageCheck, PackageX, Smartphone, Banknote, CreditCard, Landmark } from 'lucide-react';
import { db } from '@/lib/db';
import { getCurrentSession } from '@/lib/auth/session';
import { Badge } from '@/components/ui/Badge';
import { buttonClasses } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { formatKz } from '@/lib/utils/format';

// Depende de `searchParams`, da sessão e da base de dados a cada pedido.
export const instant = false;

interface Props {
  searchParams: Promise<{ order?: string; orderId?: string; orderIds?: string }>;
}

export const metadata = {
  title: 'Encomenda Confirmada | CasaFarma Angola',
  description: 'Confirmação de pedido e dados de pagamento Multicaixa Express / EMIS.',
};

export default async function OrderSuccessPage({ searchParams }: Props) {
  // `connection()` opta por renderização por pedido antes de ler sessão/BD.
  await connection();

  const session = await getCurrentSession();
  if (!session || session.role !== 'CUSTOMER') {
    redirect('/auth/login?redirect=/orders');
  }

  const { order, orderId, orderIds } = await searchParams;

  // O checkout multi-farmácia devolve `orderIds`; `orderId` mantém-se por
  // compatibilidade com links antigos de uma única encomenda.
  const uniqueOrderIds = Array.from(
    new Set(
      (orderIds || orderId || '')
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean)
    )
  );

  const fetchedOrders = await Promise.all(uniqueOrderIds.map((id) => db.order.findById(id)));
  const hasInvalidOrder =
    uniqueOrderIds.length === 0 ||
    fetchedOrders.some((item) => !item || item.customerId !== session.userId);

  if (hasInvalidOrder) {
    // Não revela se o ID existe: qualquer encomenda que não pertença ao utente
    // autenticado é tratada como inexistente.
    return (
      <div className="flex min-h-[70vh] items-center justify-center py-6">
        <Card className="mx-auto max-w-md space-y-4 p-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-lg bg-warning-tint">
            <PackageX size={28} className="text-warning" aria-hidden />
          </div>
          <h1 className="text-xl font-bold text-ink">Encomenda não encontrada</h1>
          <p className="text-sm leading-relaxed text-text-secondary">
            Não foi possível localizar esta encomenda na sua conta. Verifique o link
            recebido ou consulte os seus pedidos.
          </p>
          <Link
            href="/orders"
            className={buttonClasses({ size: 'lg', className: 'w-full gap-2' })}
          >
            <PackageCheck size={18} aria-hidden />
            Ver os meus pedidos
          </Link>
        </Card>
      </div>
    );
  }

  const dbOrders = fetchedOrders.filter(
    (item): item is NonNullable<(typeof fetchedOrders)[number]> => Boolean(item)
  );
  const orderNumber = dbOrders.length
    ? dbOrders.map((item) => item.orderNumber).join(', ')
    : order || 'N/A';
  const checkoutTotal = dbOrders.reduce((total, item) => total + item.totalAmount, 0);
  const isMultipleOrders = dbOrders.length > 1;

  const steps = [
    {
      title: 'Separação e validação',
      description:
        'A farmácia credenciada confere o stock e a receita médica anexada.',
    },
    {
      title: 'Despacho logístico',
      description: 'O estafeta motorizado recebe a embalagem lacrada para entrega.',
    },
    {
      title: 'Receção segura',
      description:
        'Acompanhe as notificações por WhatsApp/SMS até à entrega final.',
    },
  ];

  return (
    <div className="flex min-h-[70vh] items-center justify-center py-6">
      <div className="mx-auto max-w-xl space-y-6 text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-lg bg-success-tint">
          <CheckCircle2 size={40} className="text-success" aria-hidden />
        </div>

        <div className="space-y-2">
          <Badge tone="success" icon={<CheckCircle2 size={14} aria-hidden />}>
            Encomenda registada com sucesso
          </Badge>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Obrigado pela sua encomenda!
          </h1>
          <p className="mx-auto max-w-md text-sm leading-relaxed text-text-secondary">
            A sua solicitação foi recebida e encaminhada para separação farmacêutica conforme
            as diretrizes do MINSA.
          </p>
        </div>

        {/* Número da encomenda */}
        <Card className="border-brand/30 bg-brand-tint p-5">
          <span className="block text-xs font-bold uppercase tracking-wider text-brand">
            Número oficial da encomenda
          </span>
          <span className="mt-1 block font-mono text-xl font-bold text-brand-active sm:text-2xl">
            #{orderNumber}
          </span>
          <p className="mt-1 text-xs text-brand/80">
            Enviámos uma confirmação por SMS e WhatsApp com o resumo detalhado.
          </p>
        </Card>

        {/* Resumo do checkout quando o carrinho envolve várias farmácias */}
        {isMultipleOrders && (
          <Card className="space-y-3 p-5 text-left">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-ink">
                Resumo do checkout • {dbOrders.length} farmácias
              </span>
              <span className="font-mono text-xs text-text-muted">
                {dbOrders.length} encomendas
              </span>
            </div>
            <ul className="space-y-2">
              {dbOrders.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 text-sm"
                >
                  <span className="font-mono text-xs text-text-secondary">
                    #{item.orderNumber}
                  </span>
                  <span className="font-bold tabular-nums text-ink">
                    {formatKz(item.totalAmount)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between border-t border-border pt-2 text-sm">
              <span className="font-bold text-ink">Total do checkout</span>
              <span className="font-bold tabular-nums text-brand">
                {formatKz(checkoutTotal)}
              </span>
            </div>
            <p className="text-xs text-text-muted">
              Cada farmácia prepara e cobra a sua encomenda separadamente. O valor total
              corresponde à soma de todas as encomendas e respetivas taxas de entrega.
            </p>
          </Card>
        )}

        {/* Instruções de pagamento por encomenda */}
        {dbOrders.map((dbOrder) => {
          if (!dbOrder.paymentDetails) return null;
          const isRefunded = Boolean(dbOrder.paymentDetails.refundedAt);
          const isPaid = Boolean(dbOrder.paymentDetails.isPaid);

          return (
            <Card key={dbOrder.id} className="space-y-3 border-brand p-5 text-left">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
                <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-ink">
                  {dbOrder.paymentMethod === 'MULTICAIXA_EXPRESS' && (
                    <Smartphone size={16} className="text-brand" aria-hidden />
                  )}
                  {dbOrder.paymentMethod === 'MULTICAIXA_REFERENCE' && (
                    <Landmark size={16} className="text-brand" aria-hidden />
                  )}
                  {dbOrder.paymentMethod === 'CASH_ON_DELIVERY' && (
                    <Banknote size={16} className="text-brand" aria-hidden />
                  )}
                  {dbOrder.paymentMethod === 'POS_ON_DELIVERY' && (
                    <CreditCard size={16} className="text-brand" aria-hidden />
                  )}
                  Instruções de pagamento: {dbOrder.paymentDetails.methodLabel}
                </span>
                <Badge
                  tone={isRefunded ? 'neutral' : isPaid ? 'success' : 'warning'}
                  size="sm"
                >
                  {isRefunded ? 'Reembolsado' : isPaid ? 'Pago' : 'Pendente'}
                </Badge>
              </div>

              {isMultipleOrders && (
                <p className="font-mono text-xs text-text-muted">
                  Encomenda #{dbOrder.orderNumber}
                </p>
              )}

              {dbOrder.paymentMethod === 'MULTICAIXA_EXPRESS' && (
                <div className="space-y-2 text-sm text-text-secondary">
                  <p>
                    {isPaid
                      ? 'Débito confirmado no valor de '
                      : 'Enviámos uma solicitação de débito no valor de '}
                    <strong className="text-ink">{formatKz(dbOrder.totalAmount)}</strong> para o
                    telemóvel:
                  </p>
                  <div className="rounded-md border border-border bg-surface-alt p-2.5 text-center font-mono text-sm font-bold text-ink">
                    {dbOrder.paymentDetails.mcxPhone || dbOrder.customerPhone}
                  </div>
                  <p className="text-xs text-text-muted">
                    {isPaid
                      ? 'O pagamento foi confirmado na aplicação Multicaixa Express.'
                      : 'Abra a aplicação Multicaixa Express no seu telemóvel e introduza o seu PIN para autorizar.'}
                  </p>
                </div>
              )}

              {dbOrder.paymentMethod === 'MULTICAIXA_REFERENCE' && (
                <div className="space-y-2 text-sm">
                  <p className="text-text-secondary">
                    {isPaid ? (
                      <>
                        Referência liquidada no valor de{' '}
                        <strong className="text-ink">{formatKz(dbOrder.totalAmount)}</strong>.
                      </>
                    ) : (
                      <>
                        Efetue o pagamento no ATM ou internet banking em{' '}
                        <strong className="text-ink">
                          Pagamentos &gt; Pagamentos por referência
                        </strong>
                        :
                      </>
                    )}
                  </p>
                  <div className="grid grid-cols-3 gap-2 rounded-md border border-border bg-surface-alt p-2.5 text-center font-mono">
                    <div>
                      <span className="block text-xs font-bold text-text-muted">Entidade</span>
                      <strong className="text-sm text-ink">
                        {dbOrder.paymentDetails.entity || '00123'}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-xs font-bold text-text-muted">Referência</span>
                      <strong className="text-sm text-brand">
                        {dbOrder.paymentDetails.reference || '842 190 321'}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-xs font-bold text-text-muted">Montante</span>
                      <strong className="text-sm text-ink">{formatKz(dbOrder.totalAmount)}</strong>
                    </div>
                  </div>
                </div>
              )}

              {dbOrder.paymentMethod === 'CASH_ON_DELIVERY' && (
                <div className="space-y-1 text-sm text-text-secondary">
                  <p>
                    Pagamento contra-entrega no valor de{' '}
                    <strong className="text-ink">{formatKz(dbOrder.totalAmount)}</strong> em
                    dinheiro ao estafeta.
                  </p>
                  {dbOrder.paymentDetails.needsChangeFor && (
                    <p className="text-brand">
                      Troco solicitado para{' '}
                      {formatKz(dbOrder.paymentDetails.needsChangeFor)}.
                    </p>
                  )}
                </div>
              )}

              {dbOrder.paymentMethod === 'POS_ON_DELIVERY' && (
                <p className="text-sm text-text-secondary">
                  O estafeta trará um terminal de pagamento automático (TPA móvel) para
                  pagamento com cartão Multicaixa.
                </p>
              )}

              {isRefunded && (
                <p className="border-t border-border pt-2 text-xs font-medium text-text-muted">
                  Reembolso registado
                  {dbOrder.paymentDetails.refundedAt
                    ? ` em ${new Date(dbOrder.paymentDetails.refundedAt).toLocaleString('pt-AO')}`
                    : ''}
                  {dbOrder.paymentDetails.refundNote
                    ? ` — ${dbOrder.paymentDetails.refundNote}`
                    : ''}
                </p>
              )}
            </Card>
          );
        })}

        {/* Próximos passos */}
        <Card className="space-y-3 p-5 text-left">
          <h2 className="text-xs font-bold uppercase tracking-wider text-ink">
            Etapas do rastreamento em tempo real
          </h2>
          <ol className="space-y-2">
            {steps.map((step, index) => (
              <li key={step.title} className="flex items-start gap-2.5 text-sm text-text-secondary">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm bg-brand-tint text-xs font-bold text-brand">
                  {index + 1}
                </span>
                <span>
                  <strong className="text-ink">{step.title}:</strong> {step.description}
                </span>
              </li>
            ))}
          </ol>
        </Card>

        <div className="flex flex-col gap-3 pt-2 sm:flex-row">
          <Link
            href="/orders"
            className={buttonClasses({ size: 'lg', className: 'flex-1 gap-2' })}
          >
            <PackageCheck size={18} aria-hidden />
            Acompanhar pedido
          </Link>
          <Link
            href="/marketplace"
            className={buttonClasses({ variant: 'secondary', size: 'lg', className: 'flex-1' })}
          >
            Continuar a comprar
          </Link>
        </div>
      </div>
    </div>
  );
}
