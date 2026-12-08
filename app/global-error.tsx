'use client';

// ==============================================================================
// CasaFarma - Erro Global (falhas no layout raiz)
// ==============================================================================

import './globals.css';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="pt" className="h-full antialiased">
      <body className="min-h-full bg-surface text-ink">
        <div className="flex min-h-screen items-center justify-center px-4">
          <div className="w-full max-w-md space-y-4 rounded-lg border border-border bg-surface-raised p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-lg bg-danger-tint text-danger">
              <AlertTriangle size={28} aria-hidden />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-ink">Erro inesperado</h1>
            <p className="text-sm leading-relaxed text-text-secondary">
              A aplicação encontrou um problema ao carregar. Tente novamente.
            </p>
            {error.digest && (
              <p className="break-all font-mono text-xs text-text-muted">
                Referência: {error.digest}
              </p>
            )}
            <button
              type="button"
              onClick={reset}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-brand px-4 text-sm font-medium text-surface transition-colors hover:bg-brand-hover"
            >
              <RotateCcw size={16} aria-hidden />
              Recarregar
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
