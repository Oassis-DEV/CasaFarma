'use client';

import React, { useId } from 'react';
import { cn } from '@/lib/utils/cn';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
}

/** Área de texto do design system: 16px, borda quente e mensagens acessíveis. */
export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, hint, error, id, rows = 4, ...props }, ref) => {
    const generatedId = useId();
    const textareaId = id || generatedId;
    const messageId = `${textareaId}-message`;
    const describedBy = error || hint ? messageId : undefined;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label htmlFor={textareaId} className="block text-sm font-medium text-ink">
            {label}
          </label>
        )}

        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'w-full rounded-md border bg-surface-raised px-4 py-3 text-base leading-relaxed text-ink',
            'placeholder:text-text-muted',
            error ? 'border-2 border-danger' : 'border-border',
            className
          )}
          {...props}
        />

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

Textarea.displayName = 'Textarea';
