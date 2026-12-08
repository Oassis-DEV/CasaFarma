// ==============================================================================
// CasaFarma - Página 404 (Recurso Não Encontrado)
// ==============================================================================

import Link from 'next/link';
import { PackageSearch } from 'lucide-react';
import { buttonClasses } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

export const metadata = {
  title: 'Página não encontrada',
  description: 'O recurso que procura não existe ou foi removido do CasaFarma.',
};

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4">
      <Card className="w-full max-w-md space-y-4 p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-lg bg-brand-tint text-brand">
          <PackageSearch size={28} aria-hidden />
        </div>
        <p className="font-mono text-sm font-bold uppercase tracking-wider text-brand">
          Erro 404
        </p>
        <h1 className="text-xl font-bold tracking-tight text-ink">Página não encontrada</h1>
        <p className="text-sm leading-relaxed text-text-secondary">
          O endereço que introduziu não existe, foi movido ou o medicamento já não está
          disponível no catálogo.
        </p>
        <div className="flex flex-col gap-2 pt-2 sm:flex-row">
          <Link href="/marketplace" className={buttonClasses({ className: 'flex-1' })}>
            Explorar medicamentos
          </Link>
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
