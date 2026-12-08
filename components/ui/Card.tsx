import React from 'react';
import { cn } from '@/lib/utils/cn';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  as?: 'div' | 'section' | 'article' | 'aside';
}

/**
 * Superfície elevada do design system: branco, borda quente, raio 12px.
 * Sem sombras — apenas bordas e mudança de fundo.
 */
export function Card({ as: Tag = 'div', className, ...props }: CardProps) {
  return (
    <Tag
      className={cn(
        'rounded-lg border border-border bg-surface-raised transition-colors',
        className
      )}
      {...props}
    />
  );
}
