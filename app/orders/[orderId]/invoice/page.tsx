// ==============================================================================
// CasaFarma - Recibo/Fatura da encomenda do utente (Server Component)
// Acesso restrito ao dono da encomenda; layout optimizado para impressão.
// ==============================================================================

import React from 'react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { connection } from 'next/server';
import {
  ArrowLeft,
  Banknote,
  Building2,
  CreditCard,
  FileText,
  Landmark,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Smartphone,
  Store,
  Truck,
} from 'lucide-react';
import { db } from '@/lib/db';
import { getCurrentSession } from '@/lib/auth/session';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { OrderStatusBadge } from '@/components/ui/OrderStatusBadge';
import { formatDate, formatKz } from '@/lib/utils/format';
import PrintButton from './PrintButton';

export const instant = false;

export const metadata = {
  title: 'Recibo da encomenda | CasaFarma Angola',
  description: 'Comprovativo detalhado da encomenda CasaFarma.',
  robots: { index: false, follow: false },
};

interface Props {
  params: Promise<{ orderId: string }>;
}

function PaymentIcon({ method }: { method: string }) {
  if (method === 'CASH_ON_DELIVERY') return <Banknote size={16} aria-hidden />;
  if (method === 'POS_ON_DELIVERY') return <CreditCard size={16} aria-hidden />;
  if (method === 'BANK_TRANSFER') return <Landmark size={16} aria-hidden />;
  return <Smartphone size={16} aria-hidden />;
}

export default async function OrderInvoicePage({ params }: Props) {
  await connection();

  const session = await getCurrentSession();
  if (!session || session.role !== 'CUSTOMER') {
    redirect('/auth/login?redirect=/orders');
  }

  const { orderId } = await params;
  const order = await db.order.findByIdWithDetails(orderId);

  // Anti-IDOR: uma encomenda de outro utente é tratada como inexistente.
  if (!order || order.customerId !== session.userId) {
    notFound();
  }

  const customer = await db.user.findById(session.userId);
  const pharmacy = order.pharmacy;
  const payment = order.paymentDetails;
  const isRefunded = Boolean(payment?.refundedAt);
  const isPaid = Boolean(payment?.isPaid);
  const paymentLabel = payment?.methodLabel || order.paymentMethod;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {/* Ações fora do documento */}
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link
          href="/orders"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-brand hover:underline"
        >
          <ArrowLeft size={16} aria-hidden />
          Voltar aos meus pedidos
        </Link>
        <PrintButton />
      </div>

      <Card className="space-y-6 p-5 sm:p-7 print:border-0 print:p-0 print:shadow-none">
        {/* Cabeçalho */}
        <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-start">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-brand text-base font-bold text-surface">
              CF
            </span>
            <div>
              <span className="block text-lg font-bold tracking-tight text-ink">
                CasaFarma Angola
              </span>
              <span className="block text-xs text-text-muted">
                Marketplace regulado de medicamentos e saúde
              </span>
              <span className="mt-0.5 block text-xs text-text-muted">
                Em conformidade com MINSA / ARMED / OFA
              </span>
            </div>
          </div>

          <div className="sm:text-right">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand">
              <FileText size={14} aria-hidden />
              Fatura / Recibo
            </span>
            <span className="mt-1 block font-mono text-base font-bold text-ink">
              #{order.orderNumber}
            </span>
            <span className="block text-xs text-text-muted">
              Emitido em {formatDate(order.createdAt)}
            </span>
            <div className="mt-2 flex sm:justify-end">
              <OrderStatusBadge status={order.status} />
            </div>
          </div>
        </div>

        {/* Partes */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <section className="rounded-md border border-border bg-surface-alt p-4">
            <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-text-muted">
              <Building2 size={14} aria-hidden />
              Farmácia emitente
            </h2>
            <p className="mt-2 text-sm font-bold text-ink">
              {pharmacy?.tradeName || 'Farmácia parceira CasaFarma'}
            </p>
            {pharmacy?.legalName && (
              <p className="text-xs text-text-secondary">{pharmacy.legalName}</p>
            )}
            {pharmacy && (
              <dl className="mt-2 space-y-1 text-xs text-text-secondary">
                <div className="flex justify-between gap-3">
                  <dt>NIF</dt>
                  <dd className="font-mono text-ink">{pharmacy.nif}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>Alvará</dt>
                  <dd className="font-mono text-ink">{pharmacy.alvaraComercialNumber}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>Licença MINSA</dt>
                  <dd className="font-mono text-ink">{pharmacy.licencaMinsaNumber}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>RT / OFA</dt>
                  <dd className="text-right font-medium text-ink">
                    {pharmacy.responsavelTecnico} · {pharmacy.carteiraProfissional}
                  </dd>
                </div>
              </dl>
            )}
            {pharmacy && (
              <p className="mt-2 flex items-start gap-1.5 text-xs text-text-secondary">
                <MapPin size={13} className="mt-0.5 shrink-0" aria-hidden />
                <span>
                  {pharmacy.street}
                  {pharmacy.referencePoint ? ` · Ref.: ${pharmacy.referencePoint}` : ''}
                  <span className="block text-text-muted">
                    {pharmacy.municipality}, {pharmacy.province}
                  </span>
                </span>
              </p>
            )}
          </section>

          <section className="rounded-md border border-border bg-surface-alt p-4">
            <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-text-muted">
              <ShieldCheck size={14} aria-hidden />
              Utente
            </h2>
            <p className="mt-2 text-sm font-bold text-ink">
              {order.customerName || customer?.fullName || session.fullName}
            </p>
            <dl className="mt-2 space-y-1 text-xs text-text-secondary">
              <div className="flex justify-between gap-3">
                <dt>Telefone</dt>
                <dd className="font-mono text-ink">{order.customerPhone}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>NIF</dt>
                <dd className="font-mono text-ink">{customer?.nif || 'Não indicado'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>E-mail</dt>
                <dd className="break-all text-right text-ink">{customer?.email || '—'}</dd>
              </div>
            </dl>
          </section>
        </div>

        {/* Entrega */}
        <section className="rounded-md border border-border p-4">
          <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-text-muted">
            {order.deliveryType === 'STORE_PICKUP' ? (
              <Store size={14} aria-hidden />
            ) : (
              <Truck size={14} aria-hidden />
            )}
            {order.deliveryType === 'STORE_PICKUP'
              ? 'Levantamento no balcão'
              : 'Entrega ao domicílio'}
          </h2>
          {order.deliveryType === 'STORE_PICKUP' ? (
            <p className="mt-1.5 text-sm text-text-secondary">
              {pharmacy?.tradeName || 'Farmácia parceira'} ·{' '}
              {pharmacy ? `${pharmacy.street}, ${pharmacy.municipality}` : 'Consultar morada'}
            </p>
          ) : (
            <p className="mt-1.5 text-sm text-text-secondary">
              {order.shippingStreet}
              {order.shippingDistrict ? `, ${order.shippingDistrict}` : ''} ·{' '}
              {order.shippingMunicipality}, {order.shippingProvince}
              {order.shippingReferencePoint && (
                <span className="mt-0.5 block text-xs text-text-muted">
                  Ponto de referência: {order.shippingReferencePoint}
                </span>
              )}
            </p>
          )}
        </section>

        {/* Itens */}
        <section className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Medicamentos ({order.items.length})
          </h2>
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead className="bg-surface-alt text-xs uppercase tracking-wide text-text-muted">
                <tr>
                  <th scope="col" className="px-3 py-2 font-bold">Descrição</th>
                  <th scope="col" className="px-3 py-2 text-center font-bold">Qtd.</th>
                  <th scope="col" className="px-3 py-2 text-right font-bold">Preço</th>
                  <th scope="col" className="px-3 py-2 text-right font-bold">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {order.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3 py-2.5">
                      <span className="block font-bold text-ink">{item.productName}</span>
                      <span className="block text-xs text-text-muted">
                        {item.dosage} · {item.presentation}
                        {item.requiresPrescription ? ' · Receita médica' : ''}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-center tabular-nums text-ink">
                      {item.quantity}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-ink">
                      {formatKz(item.unitPrice)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold tabular-nums text-ink">
                      {formatKz(item.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Totais */}
        <section className="ml-auto w-full max-w-sm space-y-1.5 text-sm">
          <div className="flex items-center justify-between text-text-secondary">
            <span>Subtotal dos medicamentos</span>
            <span className="font-bold tabular-nums text-ink">{formatKz(order.subtotal)}</span>
          </div>
          <div className="flex items-center justify-between text-text-secondary">
            <span>
              Taxa de entrega
              {order.deliveryType === 'STORE_PICKUP' ? ' (levantamento)' : ''}
            </span>
            <span className="font-bold tabular-nums text-ink">
              {order.deliveryFee === 0 ? 'Grátis' : formatKz(order.deliveryFee)}
            </span>
          </div>
          <div className="flex items-center justify-between border-t border-border pt-2 text-base font-bold">
            <span className="text-ink">Total</span>
            <span className="tabular-nums text-brand">{formatKz(order.totalAmount)}</span>
          </div>
        </section>

        {/* Pagamento */}
        <section className="rounded-md border border-border bg-surface-alt p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-text-muted">
              <PaymentIcon method={order.paymentMethod} />
              Pagamento
            </h2>
            <Badge tone={isRefunded ? 'neutral' : isPaid ? 'success' : 'warning'} size="sm">
              {isRefunded ? 'Reembolsado' : isPaid ? 'Pago' : 'Pendente'}
            </Badge>
          </div>
          <p className="mt-2 text-sm font-medium text-ink">{paymentLabel}</p>
          {payment?.reference && (
            <p className="mt-1 text-xs text-text-secondary">
              Entidade <strong className="font-mono text-ink">{payment.entity}</strong> · Referência{' '}
              <strong className="font-mono text-ink">{payment.reference}</strong>
            </p>
          )}
          {payment?.paidAt && (
            <p className="mt-1 text-xs text-text-secondary">
              Confirmado em {formatDate(payment.paidAt)}
            </p>
          )}
          {isRefunded && payment?.refundedAt && (
            <p className="mt-1 text-xs text-text-secondary">
              Reembolso registado em {formatDate(payment.refundedAt)}
              {payment.refundNote ? ` — ${payment.refundNote}` : ''}
            </p>
          )}
          {order.deliveryType === 'HOME_DELIVERY' && order.paymentMethod === 'CASH_ON_DELIVERY' && (
            <p className="mt-1 flex items-center gap-1 text-xs text-text-secondary">
              <Banknote size={13} aria-hidden />
              Pagamento em numerário no ato da entrega.
            </p>
          )}
        </section>

        {/* Contactos e nota */}
        <div className="space-y-1 border-t border-border pt-4 text-xs text-text-muted">
          {pharmacy?.contactPhone && (
            <p className="flex items-center gap-1.5">
              <Phone size={12} aria-hidden />
              {pharmacy.contactPhone}
            </p>
          )}
          {pharmacy?.contactEmail && (
            <p className="flex items-center gap-1.5">
              <Mail size={12} aria-hidden />
              {pharmacy.contactEmail}
            </p>
          )}
          <p className="pt-1">
            Documento informativo gerado eletronicamente pela CasaFarma. A fatura fiscal
            certificada será emitida após a integração com o sistema de faturação angolano.
          </p>
          <p>
            Dúvidas sobre esta encomenda? Contacte a farmácia emitente ou o apoio CasaFarma
            indicando o número <strong className="font-mono text-ink">{order.orderNumber}</strong>.
          </p>
        </div>
      </Card>
    </div>
  );
}
