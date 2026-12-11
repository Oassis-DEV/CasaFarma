'use client';

// ==============================================================================
// CasaFarma - Gestor de Livro de Endereços do Utente (V1-012)
// ==============================================================================

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Pencil,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import {
  createAddressAction,
  deleteAddressAction,
  setDefaultAddressAction,
  updateAddressAction,
} from '@/app/actions/profile';
import { ANGOLA_PROVINCES } from '@/lib/auth/constants';
import type { DbAddress, DbDeliveryZone } from '@/lib/db/types';
import { calculateDeliveryFee } from '@/lib/logistics/angolaDelivery';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { cn } from '@/lib/utils/cn';

interface Props {
  initialAddresses: DbAddress[];
  deliveryZones: DbDeliveryZone[];
}

export default function AddressesManager({ initialAddresses, deliveryZones }: Props) {
  const [addresses, setAddresses] = useState<DbAddress[]>(initialAddresses);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [busyId, setBusyId] = useState<string | null>(null);

  // Modal de criação/edição
  const [formOpen, setFormOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<DbAddress | null>(null);
  const [label, setLabel] = useState('');
  const [province, setProvince] = useState('Luanda');
  const [municipality, setMunicipality] = useState('');
  const [districtOrBairro, setDistrictOrBairro] = useState('');
  const [street, setStreet] = useState('');
  const [buildingNumber, setBuildingNumber] = useState('');
  const [referencePoint, setReferencePoint] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formBusy, setFormBusy] = useState(false);

  // Modal de confirmação de eliminação
  const [deletingAddress, setDeletingAddress] = useState<DbAddress | null>(null);

  const luandaMunicipalities = useMemo(() => {
    const set = new Set<string>();
    for (const zone of deliveryZones) {
      if (zone.province.toLowerCase() === 'luanda') {
        for (const m of zone.municipalities) {
          set.add(m);
        }
      }
    }
    return Array.from(set);
  }, [deliveryZones]);

  const openCreateModal = () => {
    setEditingAddress(null);
    setLabel('');
    setProvince('Luanda');
    setMunicipality(luandaMunicipalities[0] ?? 'Luanda');
    setDistrictOrBairro('');
    setStreet('');
    setBuildingNumber('');
    setReferencePoint('');
    setIsDefault(addresses.length === 0);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (address: DbAddress) => {
    setEditingAddress(address);
    setLabel(address.label ?? '');
    setProvince(address.province);
    setMunicipality(address.municipality);
    setDistrictOrBairro(address.districtOrBairro);
    setStreet(address.street);
    setBuildingNumber(address.buildingNumber ?? '');
    setReferencePoint(address.referencePoint);
    setIsDefault(address.isDefault);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormBusy(true);
    setFormError(null);
    setFeedback(null);

    const formData = new FormData();
    formData.append('label', label);
    formData.append('province', province);
    formData.append('municipality', municipality);
    formData.append('districtOrBairro', districtOrBairro);
    formData.append('street', street);
    formData.append('buildingNumber', buildingNumber);
    formData.append('referencePoint', referencePoint);
    formData.append('isDefault', isDefault ? 'true' : 'false');

    try {
      const result = editingAddress
        ? await updateAddressAction(editingAddress.id, formData)
        : await createAddressAction(formData);

      if (!result.success) {
        setFormError(result.message || 'Não foi possível guardar a morada.');
        return;
      }

      if (result.addresses) {
        setAddresses(result.addresses);
      }
      setFeedback({
        type: 'success',
        text: result.message || 'Morada guardada com sucesso.',
      });
      setFormOpen(false);
    } catch {
      setFormError('Erro de comunicação com o servidor. Tente novamente.');
    } finally {
      setFormBusy(false);
    }
  };

  const handleSetDefault = async (addressId: string) => {
    setBusyId(`default-${addressId}`);
    setFeedback(null);
    try {
      const result = await setDefaultAddressAction(addressId);
      if (!result.success) {
        setFeedback({
          type: 'error',
          text: result.message || 'Não foi possível definir a morada predefinida.',
        });
        return;
      }
      if (result.addresses) setAddresses(result.addresses);
      setFeedback({ type: 'success', text: result.message || 'Morada predefinida atualizada.' });
    } catch {
      setFeedback({ type: 'error', text: 'Erro de comunicação com o servidor.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingAddress) return;
    setBusyId(`delete-${deletingAddress.id}`);
    setFeedback(null);
    try {
      const result = await deleteAddressAction(deletingAddress.id);
      if (!result.success) {
        setFeedback({
          type: 'error',
          text: result.message || 'Não foi possível eliminar a morada.',
        });
        return;
      }
      if (result.addresses) setAddresses(result.addresses);
      setFeedback({ type: 'success', text: result.message || 'Morada removida.' });
      setDeletingAddress(null);
    } catch {
      setFeedback({ type: 'error', text: 'Erro de comunicação com o servidor.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
            Livro de endereços
          </h1>
          <p className="text-sm leading-relaxed text-text-secondary">
            Guarde as suas moradas em Angola. A morada predefinida é selecionada automaticamente no
            checkout.
          </p>
        </div>

        <Button onClick={openCreateModal} className="shrink-0 gap-1.5 self-start sm:self-auto">
          <Plus size={16} aria-hidden />
          Nova morada
        </Button>
      </div>

      {feedback && (
        <Alert
          tone={feedback.type === 'success' ? 'success' : 'danger'}
          icon={
            feedback.type === 'success' ? (
              <CheckCircle2 size={18} aria-hidden />
            ) : (
              <AlertTriangle size={18} aria-hidden />
            )
          }
        >
          {feedback.text}
        </Alert>
      )}

      {addresses.length === 0 ? (
        <Card>
          <EmptyState
            icon={<MapPin size={32} aria-hidden />}
            title="Ainda não guardou moradas"
            description="Adicione uma morada de entrega em Luanda ou noutra província para acelerar as suas encomendas."
            action={
              <Button onClick={openCreateModal} className="gap-1.5">
                <Plus size={16} aria-hidden />
                Adicionar primeira morada
              </Button>
            }
          />
        </Card>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {addresses.map((address) => {
            const deliveryCalc = calculateDeliveryFee(
              address.province,
              address.municipality,
              'HOME_DELIVERY',
              deliveryZones
            );

            return (
              <li key={address.id}>
                <Card
                  className={cn(
                    'flex h-full flex-col justify-between gap-4 p-5',
                    address.isDefault && 'border-brand'
                  )}
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-sm font-bold text-ink">
                        <MapPin size={15} className="text-brand" aria-hidden />
                        {address.label || `${address.municipality}, ${address.province}`}
                      </span>
                      {address.isDefault ? (
                        <Badge tone="brand" size="sm" icon={<Star size={11} aria-hidden />}>
                          Predefinida
                        </Badge>
                      ) : null}
                    </div>

                    <div className="space-y-1 text-sm text-text-secondary">
                      <p className="font-medium text-ink">
                        {address.street}
                        {address.buildingNumber ? `, ${address.buildingNumber}` : ''}
                      </p>
                      <p>
                        {address.districtOrBairro} · {address.municipality}, {address.province}
                      </p>
                      <p className="text-xs text-text-muted">
                        Referência: {address.referencePoint}
                      </p>
                    </div>

                    <div className="rounded-sm border border-border bg-surface-alt px-3 py-2 text-xs text-text-secondary">
                      Zona logística: <strong className="text-ink">{deliveryCalc.zoneName}</strong> ·{' '}
                      <span className="font-semibold tabular-nums text-brand">
                        {deliveryCalc.formattedFee}
                      </span>{' '}
                      ({deliveryCalc.estimatedTime})
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                    {!address.isDefault && (
                      <Button
                        variant="secondary"
                        onClick={() => handleSetDefault(address.id)}
                        disabled={busyId !== null}
                        className="gap-1.5 px-3 text-xs"
                      >
                        {busyId === `default-${address.id}` ? (
                          <Spinner size={14} />
                        ) : (
                          <Star size={14} aria-hidden />
                        )}
                        Definir predefinida
                      </Button>
                    )}

                    <Button
                      variant="ghost"
                      onClick={() => openEditModal(address)}
                      disabled={busyId !== null}
                      className="gap-1.5 px-3 text-xs"
                    >
                      <Pencil size={14} aria-hidden />
                      Editar
                    </Button>

                    <Button
                      variant="ghost"
                      onClick={() => setDeletingAddress(address)}
                      disabled={busyId !== null}
                      className="gap-1.5 px-3 text-xs text-danger hover:bg-danger-tint hover:text-danger"
                    >
                      <Trash2 size={14} aria-hidden />
                      Eliminar
                    </Button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      {/* Modal Criar / Editar */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingAddress ? 'Editar morada' : 'Nova morada de entrega'}
        description="Indique os detalhes exatos e um ponto de referência para facilitar a entrega."
        size="md"
        busy={formBusy}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)} disabled={formBusy}>
              Cancelar
            </Button>
            <Button type="submit" form="address-book-form" disabled={formBusy} className="gap-1.5">
              {formBusy && <Spinner size={16} />}
              {formBusy ? 'A guardar…' : 'Guardar morada'}
            </Button>
          </>
        }
      >
        <form id="address-book-form" onSubmit={handleSave} className="space-y-4">
          {formError && (
            <Alert tone="danger" icon={<AlertTriangle size={18} aria-hidden />}>
              {formError}
            </Alert>
          )}

          <Input
            label="Etiqueta (opcional)"
            placeholder="Ex.: Casa, Trabalho, Clínica"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            maxLength={40}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Província *"
              value={province}
              onChange={(e) => {
                const nextProv = e.target.value;
                setProvince(nextProv);
                if (nextProv === 'Luanda') {
                  setMunicipality(luandaMunicipalities[0] ?? 'Luanda');
                } else {
                  setMunicipality('');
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
                label="Município / zona *"
                value={luandaMunicipalities.includes(municipality) ? municipality : '__OTHER__'}
                onChange={(e) => {
                  setMunicipality(e.target.value === '__OTHER__' ? '' : e.target.value);
                }}
              >
                {luandaMunicipalities.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
                <option value="__OTHER__">Outro município de Luanda…</option>
              </Select>
            ) : (
              <Input
                label="Município *"
                required
                placeholder="Ex.: Benguela, Lobito, Lubango…"
                value={municipality}
                onChange={(e) => setMunicipality(e.target.value)}
              />
            )}
          </div>

          {province === 'Luanda' &&
            luandaMunicipalities.length > 0 &&
            !luandaMunicipalities.includes(municipality) && (
              <Input
                label="Nome do município em Luanda *"
                required
                placeholder="Ex.: Quiçama, Icolo e Bengo…"
                value={municipality}
                onChange={(e) => setMunicipality(e.target.value)}
              />
            )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Bairro / distrito urbano *"
              required
              placeholder="Ex.: Maianga, Alvalade, Nova Vida…"
              value={districtOrBairro}
              onChange={(e) => setDistrictOrBairro(e.target.value)}
            />
            <Input
              label="Edifício / andar / porta (opcional)"
              placeholder="Ex.: Apt. 3B, Bloco A"
              value={buildingNumber}
              onChange={(e) => setBuildingNumber(e.target.value)}
            />
          </div>

          <Input
            label="Rua / avenida / morada exata *"
            required
            placeholder="Ex.: Avenida 4 de Fevereiro, Edifício Marginal nº 14"
            value={street}
            onChange={(e) => setStreet(e.target.value)}
          />

          <Input
            label="Ponto de referência *"
            required
            placeholder="Ex.: Próximo ao Porto de Luanda, junto ao Banco BAI…"
            value={referencePoint}
            onChange={(e) => setReferencePoint(e.target.value)}
          />

          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md border border-border bg-surface-alt px-3 py-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="h-4 w-4 accent-brand"
            />
            <span>Definir como morada predefinida para o checkout</span>
          </label>
        </form>
      </Modal>

      {/* Modal Eliminar */}
      <Modal
        open={Boolean(deletingAddress)}
        onClose={() => setDeletingAddress(null)}
        title="Eliminar morada?"
        description="Esta ação remove a morada do seu livro de endereços. Encomendas já realizadas mantêm o histórico original."
        tone="danger"
        size="sm"
        busy={Boolean(busyId?.startsWith('delete-'))}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setDeletingAddress(null)}
              disabled={Boolean(busyId?.startsWith('delete-'))}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={handleConfirmDelete}
              disabled={Boolean(busyId?.startsWith('delete-'))}
              className="gap-1.5"
            >
              {busyId?.startsWith('delete-') && <Spinner size={16} />}
              Eliminar morada
            </Button>
          </>
        }
      >
        {deletingAddress ? (
          <p className="text-sm text-text-secondary">
            <strong className="text-ink">
              {deletingAddress.label || deletingAddress.municipality}
            </strong>
            {' — '}
            {deletingAddress.street}, {deletingAddress.districtOrBairro} ({deletingAddress.province})
          </p>
        ) : null}
      </Modal>
    </div>
  );
}
