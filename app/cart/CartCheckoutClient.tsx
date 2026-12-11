'use client';

// ==============================================================================
// CasaFarma - Interface do Carrinho e Checkout (Adaptado para Angola)
// Pré-preenchimento com livro de endereços (V1-012), zonas da BD e preferências
// de notificação (V1-014).
// ==============================================================================

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Banknote,
  Bell,
  Check,
  Clock,
  CreditCard,
  FileText,
  Landmark,
  LogIn,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Star,
  Store,
  Trash2,
  Truck,
  Upload,
} from 'lucide-react';
import { useCart } from '@/lib/cart/CartContext';
import { placeOrderAction } from '@/app/actions/customer';
import { createAddressAction } from '@/app/actions/profile';
import { ANGOLA_PROVINCES } from '@/lib/auth/constants';
import type { DbAddress, DbDeliveryZone } from '@/lib/db/types';
import { calculateDeliveryFee } from '@/lib/logistics/angolaDelivery';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { cn } from '@/lib/utils/cn';
import { formatKz } from '@/lib/utils/format';

interface Props {
  deliveryZones: DbDeliveryZone[];
  savedAddresses: DbAddress[];
  customerPhone: string;
  notifySms: boolean;
  notifyWhatsapp: boolean;
  isAuthenticatedCustomer: boolean;
}

const PAYMENT_OPTIONS = [
  {
    id: 'MULTICAIXA_EXPRESS',
    title: 'Multicaixa Express',
    badge: 'Mais recomendado',
    desc: 'Receba uma notificação no telemóvel e confirme com o seu PIN na app Multicaixa Express.',
    Icon: Smartphone,
  },
  {
    id: 'MULTICAIXA_REFERENCE',
    title: 'Referência EMIS (ATM / Multicaixa)',
    badge: 'EMIS oficial',
    desc: 'Gere entidade e referência EMIS válidas por 24 horas para pagar no ATM ou internet banking.',
    Icon: Landmark,
  },
  {
    id: 'CASH_ON_DELIVERY',
    title: 'Dinheiro na entrega',
    badge: 'Contra-entrega',
    desc: 'Pague em notas ao estafeta no ato do recebimento. Pode solicitar troco prévio.',
    Icon: Banknote,
  },
  {
    id: 'POS_ON_DELIVERY',
    title: 'Cartão Multicaixa no TPA móvel',
    badge: 'Contra-entrega',
    desc: 'O estafeta leva um terminal de pagamento automático (TPA) móvel.',
    Icon: CreditCard,
  },
] as const;

function formatAddressStreet(address: DbAddress): string {
  return address.buildingNumber ? `${address.street}, ${address.buildingNumber}` : address.street;
}

export default function CartCheckoutClient({
  deliveryZones,
  savedAddresses,
  customerPhone,
  notifySms,
  notifyWhatsapp,
  isAuthenticatedCustomer,
}: Props) {
  const router = useRouter();
  const {
    items,
    updateQuantity,
    removeItem,
    clearCart,
    totalItems,
    subtotal,
    hasPrescriptionItem,
    prescriptionItemCount,
  } = useCart();

  const luandaMunicipalities = useMemo(() => {
    const set = new Set<string>();
    for (const zone of deliveryZones) {
      if (zone.province.toLowerCase() === 'luanda') {
        for (const mun of zone.municipalities) {
          set.add(mun);
        }
      }
    }
    return Array.from(set);
  }, [deliveryZones]);

  const defaultAddress = useMemo(
    () => savedAddresses.find((a) => a.isDefault) ?? savedAddresses[0] ?? null,
    [savedAddresses]
  );

  // Estado da entrega (pré-preenchido com o livro de endereços e perfil)
  const [selectedAddressId, setSelectedAddressId] = useState<string>(
    defaultAddress ? defaultAddress.id : 'NEW'
  );
  const [saveNewAddress, setSaveNewAddress] = useState(false);
  const [deliveryType, setDeliveryType] = useState<'HOME_DELIVERY' | 'STORE_PICKUP'>(
    'HOME_DELIVERY'
  );
  const [province, setProvince] = useState(defaultAddress?.province ?? 'Luanda');
  const [municipality, setMunicipality] = useState(
    defaultAddress?.municipality ?? luandaMunicipalities[0] ?? 'Luanda'
  );
  const [district, setDistrict] = useState(defaultAddress?.districtOrBairro ?? '');
  const [street, setStreet] = useState(defaultAddress ? formatAddressStreet(defaultAddress) : '');
  const [referencePoint, setReferencePoint] = useState(defaultAddress?.referencePoint ?? '');
  const [phone, setPhone] = useState(customerPhone);

  // Estado do pagamento de Angola
  const [paymentMethod, setPaymentMethod] = useState<string>('MULTICAIXA_EXPRESS');
  const [mcxPhone, setMcxPhone] = useState<string>(customerPhone);
  const [needsChangeFor, setNeedsChangeFor] = useState<string>('');

  // Upload de receita médica
  const [prescriptionFile, setPrescriptionFile] = useState<File | null>(null);
  const [prescriptionPreview, setPrescriptionPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Estado do envio
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSelectSavedAddress = (addressId: string) => {
    setSelectedAddressId(addressId);
    if (addressId === 'NEW') {
      setProvince('Luanda');
      setMunicipality(luandaMunicipalities[0] ?? 'Luanda');
      setDistrict('');
      setStreet('');
      setReferencePoint('');
      return;
    }

    const chosen = savedAddresses.find((a) => a.id === addressId);
    if (!chosen) return;
    setProvince(chosen.province);
    setMunicipality(chosen.municipality);
    setDistrict(chosen.districtOrBairro);
    setStreet(formatAddressStreet(chosen));
    setReferencePoint(chosen.referencePoint);
    setSaveNewAddress(false);
  };

  // Cálculo logístico em tempo real com zonas da BD
  const deliveryCalc = useMemo(() => {
    return calculateDeliveryFee(province, municipality, deliveryType, deliveryZones);
  }, [province, municipality, deliveryType, deliveryZones]);

  const uniquePharmaciesCount = useMemo(() => {
    return new Set(items.map((i) => i.pharmacyId)).size || 1;
  }, [items]);

  const deliveryFee = deliveryCalc.fee * uniquePharmaciesCount;
  const totalAmount = subtotal + deliveryFee;

  const prescriptionItems = items.filter((i) => i.requiresPrescription);

  const handlePrescriptionUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setError('Formato de ficheiro inválido. Aceites: PDF, JPEG, PNG ou WebP.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Ficheiro demasiado grande. Tamanho máximo: 5 MB.');
      return;
    }

    setPrescriptionFile(file);
    setError(null);

    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => setPrescriptionPreview(reader.result as string);
      reader.readAsDataURL(file);
    } else {
      setPrescriptionPreview(null);
    }
  };

  const handleSubmitOrder = async () => {
    setError(null);

    if (items.length === 0) {
      setError('O carrinho está vazio.');
      return;
    }

    if (hasPrescriptionItem && !prescriptionFile) {
      setError('É obrigatório enviar a receita médica para medicamentos sob prescrição (MSRM).');
      return;
    }

    if (deliveryType === 'HOME_DELIVERY') {
      if (!municipality.trim() || !street.trim() || !phone.trim()) {
        setError(
          'Preencha o endereço de entrega completo (município, rua) e o telefone angolano (+244).'
        );
        return;
      }
    }

    if (paymentMethod === 'MULTICAIXA_EXPRESS') {
      const targetPhone = mcxPhone.trim() || phone.trim();
      if (!targetPhone) {
        setError('Indique o número de telemóvel angolano associado à sua conta Multicaixa Express.');
        return;
      }
    }

    if (paymentMethod === 'CASH_ON_DELIVERY' && needsChangeFor) {
      const changeNum = parseFloat(needsChangeFor);
      if (isNaN(changeNum) || changeNum < totalAmount) {
        setError(
          `O valor para troco deve ser superior ao valor total da encomenda (${formatKz(totalAmount)}).`
        );
        return;
      }
    }

    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.set('deliveryType', deliveryType);
      formData.set('province', province);
      formData.set('municipality', municipality);
      formData.set('district', district);
      formData.set('street', street);
      formData.set('referencePoint', referencePoint);
      formData.set('phone', phone);
      formData.set('paymentMethod', paymentMethod);
      formData.set('mcxPhone', mcxPhone || phone);
      if (needsChangeFor) {
        formData.set('needsChangeFor', needsChangeFor);
      }
      formData.set('cartItems', JSON.stringify(items));

      if (prescriptionFile) {
        formData.set('prescriptionFile', prescriptionFile);
      }

      const result = await placeOrderAction(formData);

      if (result.success && result.orderNumber) {
        if (
          isAuthenticatedCustomer &&
          deliveryType === 'HOME_DELIVERY' &&
          selectedAddressId === 'NEW' &&
          saveNewAddress &&
          district.trim().length >= 2 &&
          referencePoint.trim().length >= 3
        ) {
          const addrForm = new FormData();
          addrForm.set('province', province);
          addrForm.set('municipality', municipality);
          addrForm.set('districtOrBairro', district.trim());
          addrForm.set('street', street.trim());
          addrForm.set('referencePoint', referencePoint.trim());
          addrForm.set('isDefault', savedAddresses.length === 0 ? 'true' : 'false');
          await createAddressAction(addrForm).catch(() => undefined);
        }

        clearCart();
        const ids = result.orderIds?.length
          ? result.orderIds
          : result.orderId
            ? [result.orderId]
            : [];
        const targetUrl = ids.length
          ? `/cart/success?order=${encodeURIComponent(result.orderNumber)}&orderIds=${encodeURIComponent(ids.join(','))}`
          : `/cart/success?order=${encodeURIComponent(result.orderNumber)}`;
        router.push(targetUrl);
      } else {
        setError(result.error || 'Erro ao processar a encomenda. Tente novamente.');
      }
    } catch {
      setError('Ocorreu um erro inesperado ao conectar ao servidor. Por favor tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <Card className="mx-auto max-w-xl">
        <EmptyState
          icon={<ShoppingCart size={40} aria-hidden />}
          title="O seu carrinho está vazio"
          description="Explore o catálogo de medicamentos de farmácias licenciadas pelo MINSA em Angola."
          action={
            <Link href="/marketplace" className={buttonClasses({ className: 'gap-2' })}>
              <ShoppingCart size={18} aria-hidden />
              Explorar medicamentos
            </Link>
          }
        />
      </Card>
    );
  }

  const activeNotificationChannels = [
    notifySms ? 'SMS' : null,
    notifyWhatsapp ? 'WhatsApp' : null,
  ].filter(Boolean);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-ink sm:text-2xl">
            <ShoppingCart size={22} className="text-brand" aria-hidden />
            Finalização da encomenda
          </h1>
          <p className="text-sm text-text-secondary">
            Checkout regulado com opções de pagamento angolanas e entrega expressa.
          </p>
        </div>
        <Badge tone="brand" icon={<MapPin size={14} aria-hidden />} className="self-start">
          Angola · {totalItems} {totalItems === 1 ? 'item' : 'itens'}
        </Badge>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {/* 1. Itens */}
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-border bg-surface-alt px-4 py-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-ink">
                1. Medicamentos selecionados
              </h2>
              <span className="text-xs font-medium text-text-muted">{totalItems} un.</span>
            </div>

            <ul className="divide-y divide-border">
              {items.map((item) => (
                <li key={item.productId} className="flex items-center gap-3 p-4 sm:gap-4 sm:p-5">
                  <Link
                    href={`/marketplace/${item.productId}`}
                    className="h-16 w-16 shrink-0 overflow-hidden rounded-md border border-border bg-surface-alt sm:h-20 sm:w-20"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  </Link>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/marketplace/${item.productId}`}
                          className="line-clamp-1 block text-sm font-bold text-ink hover:text-brand"
                        >
                          {item.name}
                        </Link>
                        <p className="text-xs text-text-muted">
                          {item.dosage} · {item.presentation}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.productId)}
                        aria-label={`Remover ${item.name} do carrinho`}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-danger-tint hover:text-danger"
                      >
                        <Trash2 size={18} aria-hidden />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {item.requiresPrescription && (
                        <Badge tone="warning" size="sm" icon={<FileText size={12} aria-hidden />}>
                          Receita obrigatória
                        </Badge>
                      )}
                      <span className="truncate text-xs text-text-muted">
                        {item.pharmacyName} ({item.pharmacyMunicipality})
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                          aria-label={`Diminuir quantidade de ${item.name}`}
                          className="flex h-11 w-11 items-center justify-center rounded-md border border-border text-ink transition-colors hover:bg-surface-alt"
                        >
                          <Minus size={16} aria-hidden />
                        </button>
                        <span className="w-9 text-center text-sm font-bold tabular-nums text-ink">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                          aria-label={`Aumentar quantidade de ${item.name}`}
                          className="flex h-11 w-11 items-center justify-center rounded-md border border-border text-ink transition-colors hover:bg-surface-alt"
                        >
                          <Plus size={16} aria-hidden />
                        </button>
                      </div>

                      <span className="text-sm font-bold tabular-nums text-ink">
                        {formatKz(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          {/* 2. Receita médica */}
          {hasPrescriptionItem && (
            <Card className="space-y-4 border-warning/40 bg-warning-tint p-5">
              <div className="flex items-start gap-3">
                <FileText size={22} className="mt-0.5 shrink-0 text-warning" aria-hidden />
                <div className="space-y-1">
                  <h2 className="text-sm font-bold text-warning">
                    Upload de receita médica obrigatório (MSRM)
                  </h2>
                  <p className="text-sm leading-relaxed text-warning">
                    O carrinho contém <strong>{prescriptionItemCount}</strong>{' '}
                    medicamento(s) sob controlo especial do{' '}
                    <strong>MINSA/ARMED</strong>. Anexe a receita médica digitalizada (PDF ou
                    fotografia) para conferência pelo Farmacêutico RT.
                  </p>
                </div>
              </div>

              <div className="space-y-1 rounded-md border border-warning/30 bg-surface-raised/80 p-3">
                <span className="block text-xs font-bold uppercase tracking-wide text-warning">
                  Medicamentos com prescrição
                </span>
                {prescriptionItems.map((pi) => (
                  <div key={pi.productId} className="flex items-center gap-1.5 text-sm text-ink">
                    <span className="text-warning" aria-hidden>
                      •
                    </span>
                    <span className="font-medium">{pi.name}</span>
                    <span className="text-text-muted">({pi.dosage})</span>
                  </div>
                ))}
              </div>

              <div>
                <input
                  ref={fileInputRef}
                  id="prescription-upload"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  onChange={handlePrescriptionUpload}
                  className="sr-only"
                />
                <label
                  htmlFor="prescription-upload"
                  className={cn(
                    'block cursor-pointer rounded-md border-2 border-dashed p-5 text-center transition-colors',
                    'focus-within:ring-2 focus-within:ring-brand focus-within:ring-offset-2 focus-within:ring-offset-warning-tint',
                    prescriptionFile
                      ? 'border-success/60 bg-success-tint/60'
                      : 'border-warning/50 bg-surface-raised/60 hover:bg-surface-raised'
                  )}
                >
                  {prescriptionFile ? (
                    <div className="space-y-2">
                      {prescriptionPreview && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={prescriptionPreview}
                          alt="Pré-visualização da receita médica"
                          className="mx-auto max-h-36 rounded-md border border-border"
                        />
                      )}
                      <div className="flex flex-wrap items-center justify-center gap-1.5 text-sm">
                        <Check size={16} className="text-success" aria-hidden />
                        <span className="font-bold text-success">Ficheiro pronto:</span>
                        <span className="font-medium text-ink">{prescriptionFile.name}</span>
                        <span className="text-text-muted">
                          ({(prescriptionFile.size / 1024).toFixed(0)} KB)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setPrescriptionFile(null);
                          setPrescriptionPreview(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="min-h-11 text-sm font-medium text-danger hover:underline"
                      >
                        Remover e anexar outro ficheiro
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <Upload size={26} className="mx-auto text-warning" aria-hidden />
                      <span className="block text-sm font-bold text-warning">
                        Clique para fotografar ou anexar o PDF da receita
                      </span>
                      <span className="block text-xs text-warning/80">
                        Formatos aceites: JPG, PNG, WebP ou PDF (até 5 MB)
                      </span>
                    </div>
                  )}
                </label>
              </div>
            </Card>
          )}

          {/* 3. Entrega */}
          <Card className="space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ink">
                <MapPin size={16} className="text-brand" aria-hidden />
                2. Logística e morada de entrega
              </h2>
              <Badge tone="brand" size="sm">
                {deliveryCalc.zoneName}
              </Badge>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                aria-pressed={deliveryType === 'HOME_DELIVERY'}
                onClick={() => setDeliveryType('HOME_DELIVERY')}
                className={cn(
                  'rounded-md border-2 p-3.5 text-left transition-colors',
                  deliveryType === 'HOME_DELIVERY'
                    ? 'border-brand bg-brand-tint'
                    : 'border-border bg-surface-alt text-text-secondary hover:border-border-strong'
                )}
              >
                <div className="flex items-center justify-between">
                  <Truck size={20} className="text-brand" aria-hidden />
                  <span className="text-xs font-bold tabular-nums text-brand">
                    {deliveryCalc.formattedFee}
                  </span>
                </div>
                <span className="mt-1 block text-sm font-bold text-ink">
                  Entrega rápida ao domicílio
                </span>
                <span className="block text-xs text-text-muted">
                  Estafeta credenciado em motorizada com caixa térmica.
                </span>
              </button>

              <button
                type="button"
                aria-pressed={deliveryType === 'STORE_PICKUP'}
                onClick={() => setDeliveryType('STORE_PICKUP')}
                className={cn(
                  'rounded-md border-2 p-3.5 text-left transition-colors',
                  deliveryType === 'STORE_PICKUP'
                    ? 'border-brand bg-brand-tint'
                    : 'border-border bg-surface-alt text-text-secondary hover:border-border-strong'
                )}
              >
                <div className="flex items-center justify-between">
                  <Store size={20} className="text-brand" aria-hidden />
                  <span className="text-xs font-bold text-brand">Grátis</span>
                </div>
                <span className="mt-1 block text-sm font-bold text-ink">
                  Click &amp; Collect (levantamento)
                </span>
                <span className="block text-xs text-text-muted">
                  Levante sem filas no balcão da farmácia selecionada.
                </span>
              </button>
            </div>

            {deliveryType === 'HOME_DELIVERY' ? (
              <div className="space-y-3 pt-2">
                {isAuthenticatedCustomer && savedAddresses.length > 0 ? (
                  <div className="space-y-2 rounded-md border border-border bg-surface-alt p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-ink">
                        Endereços guardados ({savedAddresses.length})
                      </span>
                      <Link
                        href="/dashboard/customer/addresses"
                        className="text-xs font-medium text-brand hover:underline"
                      >
                        Gerir moradas
                      </Link>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {savedAddresses.map((addr) => {
                        const isSelected = selectedAddressId === addr.id;
                        return (
                          <button
                            key={addr.id}
                            type="button"
                            onClick={() => handleSelectSavedAddress(addr.id)}
                            aria-pressed={isSelected}
                            className={cn(
                              'rounded-md border p-3 text-left transition-colors',
                              isSelected
                                ? 'border-brand bg-brand-tint'
                                : 'border-border bg-surface-raised hover:border-border-strong'
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-ink">
                                {addr.label || addr.municipality}
                              </span>
                              {addr.isDefault ? (
                                <Badge tone="brand" size="sm" icon={<Star size={10} aria-hidden />}>
                                  Predefinida
                                </Badge>
                              ) : null}
                            </div>
                            <p className="mt-1 line-clamp-1 text-xs text-text-secondary">
                              {formatAddressStreet(addr)}
                            </p>
                            <p className="text-[11px] text-text-muted">
                              {addr.districtOrBairro} · {addr.municipality}, {addr.province}
                            </p>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => handleSelectSavedAddress('NEW')}
                        aria-pressed={selectedAddressId === 'NEW'}
                        className={cn(
                          'flex items-center justify-center gap-1.5 rounded-md border border-dashed p-3 text-xs font-medium transition-colors',
                          selectedAddressId === 'NEW'
                            ? 'border-brand bg-brand-tint text-brand-active'
                            : 'border-border bg-surface-raised text-text-secondary hover:border-border-strong'
                        )}
                      >
                        <Plus size={14} aria-hidden />
                        Usar outra morada
                      </button>
                    </div>
                  </div>
                ) : null}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Select
                    label="Província de Angola"
                    value={province}
                    onChange={(e) => {
                      const nextProvince = e.target.value;
                      setProvince(nextProvince);
                      setSelectedAddressId('NEW');
                      if (nextProvince !== 'Luanda') {
                        setMunicipality(`Sede de ${nextProvince}`);
                      } else {
                        setMunicipality(luandaMunicipalities[0] ?? 'Luanda');
                      }
                    }}
                  >
                    {ANGOLA_PROVINCES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </Select>

                  {province === 'Luanda' && luandaMunicipalities.length > 0 ? (
                    <Select
                      label="Município / zona"
                      value={luandaMunicipalities.includes(municipality) ? municipality : '__OTHER__'}
                      onChange={(e) => {
                        setSelectedAddressId('NEW');
                        setMunicipality(e.target.value === '__OTHER__' ? '' : e.target.value);
                      }}
                    >
                      {luandaMunicipalities.map((mun) => (
                        <option key={mun} value={mun}>
                          {mun}
                        </option>
                      ))}
                      <option value="__OTHER__">Outro município em Luanda…</option>
                    </Select>
                  ) : (
                    <Input
                      label="Município / zona"
                      type="text"
                      value={municipality}
                      onChange={(e) => {
                        setSelectedAddressId('NEW');
                        setMunicipality(e.target.value);
                      }}
                      placeholder="Ex.: Benguela Centro, Lobito…"
                    />
                  )}
                </div>

                {province === 'Luanda' &&
                  luandaMunicipalities.length > 0 &&
                  !luandaMunicipalities.includes(municipality) && (
                    <Input
                      label="Nome do município em Luanda"
                      type="text"
                      value={municipality}
                      onChange={(e) => {
                        setSelectedAddressId('NEW');
                        setMunicipality(e.target.value);
                      }}
                      placeholder="Ex.: Quiçama, Icolo e Bengo…"
                    />
                  )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    label="Bairro / distrito urbano"
                    type="text"
                    value={district}
                    onChange={(e) => {
                      setSelectedAddressId('NEW');
                      setDistrict(e.target.value);
                    }}
                    placeholder="Ex.: Maianga, Alvalade, Camama…"
                  />

                  <Input
                    label="Telefone de contacto (+244)"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+244 923 000 000"
                  />
                </div>

                <Input
                  label="Rua / edifício / morada exata"
                  type="text"
                  required
                  value={street}
                  onChange={(e) => {
                    setSelectedAddressId('NEW');
                    setStreet(e.target.value);
                  }}
                  placeholder="Ex.: Avenida 4 de Fevereiro, Edifício Marginal nº 14, 3º andar"
                />

                <Input
                  label="Ponto de referência"
                  type="text"
                  value={referencePoint}
                  onChange={(e) => {
                    setSelectedAddressId('NEW');
                    setReferencePoint(e.target.value);
                  }}
                  placeholder="Ex.: Próximo à sede do BFA, ao lado da pastelaria…"
                />

                {isAuthenticatedCustomer && selectedAddressId === 'NEW' ? (
                  <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md border border-border bg-surface-alt px-3 py-2 text-xs text-ink">
                    <input
                      type="checkbox"
                      checked={saveNewAddress}
                      onChange={(e) => setSaveNewAddress(e.target.checked)}
                      className="h-4 w-4 accent-brand"
                    />
                    <span>Guardar esta morada no meu livro de endereços para próximas compras</span>
                  </label>
                ) : null}

                <Alert
                  tone="info"
                  icon={<Clock size={18} aria-hidden />}
                  title={`Prazo estimado: ${deliveryCalc.estimatedTime}`}
                >
                  {deliveryCalc.zoneDescription} · Taxa {deliveryCalc.formattedFee}
                </Alert>
              </div>
            ) : (
              <div className="space-y-3 rounded-md border border-border bg-surface-alt p-4">
                <span className="block text-sm font-bold text-ink">
                  Instruções para levantamento
                </span>
                <p className="text-sm leading-relaxed text-text-secondary">
                  Assim que o farmacêutico validar o pedido, receberá uma notificação por
                  SMS/WhatsApp. Dirija-se ao balcão com o número do pedido{' '}
                  <strong className="font-mono text-ink">#CF-AO-…</strong> e documento de
                  identificação (BI).
                </p>
                <Input
                  label="Telefone para notificações (+244)"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+244 9XX XXX XXX"
                  className="sm:max-w-xs"
                />
              </div>
            )}
          </Card>

          {/* 4. Pagamento */}
          <Card className="space-y-4 p-5">
            <div className="space-y-0.5 border-b border-border pb-3">
              <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ink">
                <CreditCard size={16} className="text-brand" aria-hidden />
                3. Método de pagamento em Angola
              </h2>
              <p className="text-sm text-text-muted">
                Pague pelo Multicaixa Express, por referência bancária ou no ato da entrega.
              </p>
            </div>

            <div className="space-y-2.5">
              {PAYMENT_OPTIONS.map((opt) => {
                const selected = paymentMethod === opt.id;
                const Icon = opt.Icon;
                return (
                  <label
                    key={opt.id}
                    className={cn(
                      'flex cursor-pointer items-start gap-3 rounded-md border-2 p-3.5 transition-colors',
                      selected
                        ? 'border-brand bg-brand-tint'
                        : 'border-border bg-surface-alt hover:border-border-strong'
                    )}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={opt.id}
                      checked={selected}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="mt-1 h-4 w-4 accent-brand"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-sm font-bold text-ink">
                          <Icon size={16} className="text-brand" aria-hidden />
                          {opt.title}
                        </span>
                        <Badge tone="neutral" size="sm">
                          {opt.badge}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-sm text-text-secondary">{opt.desc}</p>

                      {opt.id === 'MULTICAIXA_EXPRESS' && selected && (
                        <div className="mt-3 space-y-1.5 rounded-md border border-brand/30 bg-surface-raised p-3">
                          <Input
                            label="Número de telemóvel Multicaixa Express"
                            type="tel"
                            value={mcxPhone || phone}
                            onChange={(e) => setMcxPhone(e.target.value)}
                            placeholder="+244 923 000 000"
                            hint="Será enviado um alerta de autorização instantâneo para a app associada a este número."
                          />
                        </div>
                      )}

                      {opt.id === 'CASH_ON_DELIVERY' && selected && (
                        <div className="mt-3 space-y-1.5 rounded-md border border-brand/30 bg-surface-raised p-3">
                          <Input
                            label="Precisa de troco para quanto? (opcional)"
                            type="number"
                            inputMode="numeric"
                            min={0}
                            value={needsChangeFor}
                            onChange={(e) => setNeedsChangeFor(e.target.value)}
                            placeholder={String(totalAmount + 2000)}
                            hint="O estafeta levará o valor trocado correspondente para evitar constrangimentos."
                          />
                        </div>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Resumo */}
        <div className="space-y-4 lg:sticky lg:top-20">
          <Card className="space-y-4 p-5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-ink">
              Resumo da encomenda
            </h2>

            <dl className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between text-text-secondary">
                <dt>Subtotal ({totalItems} itens)</dt>
                <dd className="font-bold tabular-nums text-ink">{formatKz(subtotal)}</dd>
              </div>

              <div className="flex items-center justify-between gap-2 text-text-secondary">
                <dt className="min-w-0">
                  Taxa de entrega ({deliveryCalc.zoneName}
                  {uniquePharmaciesCount > 1 ? ` × ${uniquePharmaciesCount} farmácias` : ''})
                </dt>
                <dd
                  className={cn(
                    'shrink-0 font-bold tabular-nums',
                    deliveryFee === 0 ? 'text-success' : 'text-ink'
                  )}
                >
                  {deliveryFee === 0 ? 'Grátis' : formatKz(deliveryFee)}
                </dd>
              </div>

              {uniquePharmaciesCount > 1 && deliveryFee > 0 && (
                <div className="rounded-sm border border-border bg-surface-alt p-2 text-xs text-text-muted">
                  O carrinho possui medicamentos de{' '}
                  <strong className="text-ink">{uniquePharmaciesCount} farmácias</strong>{' '}
                  diferentes. Será gerada uma entrega independente por farmácia.
                </div>
              )}

              <div className="flex items-end justify-between border-t border-border pt-3">
                <div>
                  <dt className="text-sm font-bold text-ink">Total a pagar</dt>
                  <span className="text-xs text-text-muted">Em Kwanzas angolanos (AOA)</span>
                </div>
                <dd className="text-right text-xl font-bold tabular-nums text-ink">
                  {formatKz(totalAmount)}
                </dd>
              </div>
            </dl>

            {hasPrescriptionItem && (
              <Alert
                tone={prescriptionFile ? 'success' : 'warning'}
                icon={
                  prescriptionFile ? (
                    <Check size={18} aria-hidden />
                  ) : (
                    <AlertTriangle size={18} aria-hidden />
                  )
                }
              >
                {prescriptionFile
                  ? 'Receita médica anexada para validação técnica da ARMED.'
                  : 'Upload obrigatório da receita médica antes de submeter.'}
              </Alert>
            )}

            {error && (
              <Alert tone="danger" icon={<AlertTriangle size={18} aria-hidden />}>
                <p>{error}</p>
                {error.toLowerCase().includes('iniciar sessão') && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    <Link
                      href="/auth/login?redirect=/cart"
                      className={buttonClasses({ variant: 'danger', className: 'px-3 text-sm' })}
                    >
                      <LogIn size={16} aria-hidden />
                      Iniciar sessão
                    </Link>
                  </div>
                )}
              </Alert>
            )}

            <Button
              size="lg"
              onClick={handleSubmitOrder}
              disabled={isSubmitting || (hasPrescriptionItem && !prescriptionFile)}
              className="w-full gap-2"
            >
              {isSubmitting ? (
                <>
                  <Spinner size={18} />
                  A processar no gateway angolano…
                </>
              ) : (
                <>
                  <ShieldCheck size={18} aria-hidden />
                  Confirmar e gerar pagamento
                </>
              )}
            </Button>

            <p className="text-center text-xs leading-relaxed text-text-muted">
              Ao confirmar, declara a autenticidade das prescrições médicas conforme a Lei dos
              Medicamentos de Angola.
            </p>
          </Card>

          <div className="space-y-2 rounded-lg border border-brand/30 bg-brand-tint p-4 text-sm text-brand-active">
            <div className="flex items-center gap-1.5 font-bold">
              <ShieldCheck size={16} aria-hidden />
              Proteção e conformidade MINSA
            </div>
            <ul className="space-y-1 text-brand">
              <li>• Farmácias autorizadas e inspecionadas pela ARMED</li>
              <li>• Embalagens seladas com proteção térmica</li>
              {isAuthenticatedCustomer ? (
                <li className="flex items-start gap-1.5 pt-1">
                  <Bell size={14} className="mt-0.5 shrink-0" aria-hidden />
                  <span>
                    Notificações:{' '}
                    <strong>
                      {activeNotificationChannels.length > 0
                        ? activeNotificationChannels.join(' e ')
                        : 'Desativadas'}
                    </strong>{' '}
                    (
                    <Link href="/dashboard/customer/profile#notificacoes" className="underline">
                      alterar
                    </Link>
                    )
                  </span>
                </li>
              ) : (
                <li>• Notificações de rastreamento configuráveis por SMS e WhatsApp</li>
              )}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
