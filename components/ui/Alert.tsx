import React from 'react';
import { cn } from '@/lib/utils/cn';

export type AlertTone = 'info' | 'success' | 'danger' | 'warning';

const toneClasses: Record<AlertTone, string> = {
  info: 'border-info/30 bg-info/10 text-info',
  success: 'border-success/30 bg-success-tint text-success',
  danger: 'border-danger/30 bg-danger-tint text-danger',
  warning: 'border-warning/30 bg-warning-tint text-warning',
};

export interface AlertProps {
  tone?: AlertTone;
  icon?: React.ReactNode;
  title?: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Alerta inline: fundo tint, borda correspondente, ícone e texto.
 * Nunca comunicar o estado apenas pela cor.
 */
export function Alert({ tone = 'info', icon, title, children, className }: AlertProps) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn('flex gap-3 rounded-md border p-4', toneClasses[tone], className)}
    >
      {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
      <div className="space-y-1 text-sm leading-relaxed">
        {title && <p className="font-bold text-ink">{title}</p>}
        <div className="text-text-secondary">{children}</div>
      </div>
    </div>
  );
}
