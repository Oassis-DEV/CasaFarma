'use client';

// ==============================================================================
// CasaFarma - Limite de Erro da Aplicação
// Captura falhas de renderização/servidor e oferece recuperação ao utilizador.
// ==============================================================================

import Link from 'next/link';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4">
      <Card className="w-full max-w-md space-y-4 p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-lg bg-danger-tint text-danger">
          <AlertTriangle size={28} aria-hidden />
        </div>
        <h1 className="text-xl font-bold tracking-tight text-ink">Algo correu mal</h1>
        <p className="text-sm leading-relaxed text-text-secondary">
          Não foi possível concluir esta operação. Pode tentar novamente ou voltar ao início
          do CasaFarma.
        </p>
        {error.digest && (
          <p className="break-all font-mono text-xs text-text-muted">
            Referência: {error.digest}
          </p>
        )}
        <div className="flex flex-col gap-2 pt-2 sm:flex-row">
          <Button onClick={reset} className="flex-1 gap-2">
            <RotateCcw size={16} aria-hidden />
            Tentar novamente
          </Button>
          <Link
            href="/"
            className={buttonClasses({ variant: 'secondary', className: 'flex-1' })}
          >
            Voltar ao início
          </Link>
        </div>
      </Card>
    </div>
  );
}
