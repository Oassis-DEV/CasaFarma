'use client';

import React, { useEffect, useId, useRef } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  tone?: 'default' | 'danger';
  /** Bloqueia o fecho por Escape/backdrop enquanto uma ação decorre. */
  busy?: boolean;
}

const sizeClasses = {
  sm: 'max-w-sm',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
} as const;

/**
 * Diálogo acessível: overlay sólido (sem blur), foco no painel, Escape e
 * clique no fundo fecham, scroll da página bloqueado enquanto aberto.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  tone = 'default',
  busy = false,
}: ModalProps) {
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, busy, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-0 sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={cn(
          'flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-lg border border-border bg-surface-raised outline-none sm:rounded-lg',
          sizeClasses[size]
        )}
      >
        <div
          className={cn(
            'flex items-start justify-between gap-4 border-b p-5',
            tone === 'danger'
              ? 'border-danger/30 bg-danger-tint'
              : 'border-border bg-surface-alt'
          )}
        >
          <div className="flex items-start gap-3">
            {tone === 'danger' && (
              <AlertTriangle size={20} className="mt-0.5 shrink-0 text-danger" aria-hidden />
            )}
            <div className="space-y-0.5">
              <h2
                id={titleId}
                className={cn(
                  'text-base font-bold',
                  tone === 'danger' ? 'text-danger' : 'text-ink'
                )}
              >
                {title}
              </h2>
              {description && (
                <p
                  id={descriptionId}
                  className={cn(
                    'text-sm leading-relaxed',
                    tone === 'danger' ? 'text-danger/80' : 'text-text-muted'
                  )}
                >
                  {description}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Fechar"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-surface hover:text-ink disabled:pointer-events-none disabled:opacity-50"
          >
            <X size={18} aria-hidden />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">{children}</div>

        {footer && (
          <div className="flex flex-col-reverse gap-2 border-t border-border bg-surface p-4 sm:flex-row sm:justify-end">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
