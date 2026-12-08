import React from 'react';
import { CheckCircle2, Clock, FlaskConical, Truck, XCircle } from 'lucide-react';
import type { PharmacyOrderStatus } from '@/lib/db';
import { Badge, type BadgeTone } from './Badge';

const statusMeta = {
  PENDING: { label: 'Pendente', tone: 'warning' as BadgeTone, Icon: Clock },
  PREPARING: { label: 'Em preparação', tone: 'info' as BadgeTone, Icon: FlaskConical },
  READY_FOR_DELIVERY: { label: 'Pronta para entrega', tone: 'brand' as BadgeTone, Icon: Truck },
  COMPLETED: { label: 'Concluída', tone: 'success' as BadgeTone, Icon: CheckCircle2 },
  CANCELLED: { label: 'Cancelada', tone: 'danger' as BadgeTone, Icon: XCircle },
} as const;

export interface OrderStatusBadgeProps {
  status: PharmacyOrderStatus;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Estado de encomenda sempre como ícone + texto + cor (nunca só cor),
 * com a mesma nomenclatura em todos os painéis.
 */
export function OrderStatusBadge({ status, size = 'sm', className }: OrderStatusBadgeProps) {
  const meta = statusMeta[status];
  const Icon = meta.Icon;

  return (
    <Badge
      tone={meta.tone}
      size={size}
      icon={<Icon size={size === 'sm' ? 12 : 14} aria-hidden />}
      className={className}
    >
      {meta.label}
    </Badge>
  );
}
