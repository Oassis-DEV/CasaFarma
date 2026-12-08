import React from 'react';
import { cn } from '@/lib/utils/cn';

export type BadgeTone = 'brand' | 'info' | 'success' | 'danger' | 'warning' | 'neutral';
export type BadgeSize = 'sm' | 'md';

const toneClasses: Record<BadgeTone, string> = {
  brand: 'bg-brand-tint text-brand',
  info: 'bg-info/10 text-info',
  success: 'bg-success-tint text-success',
  danger: 'bg-danger-tint text-danger',
  warning: 'bg-warning-tint text-warning',
  neutral: 'bg-surface-alt text-text-secondary',
};

export interface BadgeProps {
  tone?: BadgeTone;
  size?: BadgeSize;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/**
 * Badge/chip do design system: raio 4px, fundo tint, ícone + texto.
 * O estado nunca é comunicado apenas por cor.
 */
export function Badge({ tone = 'neutral', size = 'md', icon, children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-sm font-medium',
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2 py-1 text-sm',
        toneClasses[tone],
        className
      )}
    >
      {icon}
      <span>{children}</span>
    </span>
  );
}
