import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

export interface SpinnerProps {
  size?: number;
  className?: string;
  label?: string;
}

/** Indicador de carregamento acessível (texto oculto para leitores de ecrã). */
export function Spinner({ size = 18, className, label = 'A carregar' }: SpinnerProps) {
  return (
    <span className={cn('inline-flex items-center', className)}>
      <Loader2 size={size} className="animate-spin" aria-hidden />
      <span className="sr-only">{label}</span>
    </span>
  );
}
