'use client';

import React, { useId } from 'react';
import { cn } from '@/lib/utils/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  leadingIcon?: React.ReactNode;
  trailingSlot?: React.ReactNode;
}

/**
 * Input do design system: 48px de altura, 16px de texto (evita zoom no mobile),
 * label sempre visível e mensagens ligadas por aria-describedby.
 */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, hint, error, leadingIcon, trailingSlot, id, ...props }, ref) => {
    const generatedId = useId();
    const inputId = id || generatedId;
    const messageId = `${inputId}-message`;
    const describedBy = error || hint ? messageId : undefined;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label htmlFor={inputId} className="block text-sm font-medium text-ink">
            {label}
          </label>
        )}

        <div className="relative">
          {leadingIcon && (
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-muted">
              {leadingIcon}
            </span>
          )}

          <input
            ref={ref}
            id={inputId}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={cn(
              'h-12 w-full rounded-md border bg-surface-raised px-4 text-base text-ink',
              'placeholder:text-text-muted',
              error ? 'border-2 border-danger' : 'border-border',
              leadingIcon ? 'pl-11' : undefined,
              trailingSlot ? 'pr-12' : undefined,
              className
            )}
            {...props}
          />

          {trailingSlot && (
            <span className="absolute right-2 top-1/2 -translate-y-1/2">{trailingSlot}</span>
          )}
        </div>

        {(error || hint) && (
          <p
            id={messageId}
            aria-live="polite"
            className={cn('text-sm', error ? 'font-medium text-danger' : 'text-text-muted')}
          >
            {error || hint}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
