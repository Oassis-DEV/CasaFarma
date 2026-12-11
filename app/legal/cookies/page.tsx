import type { Metadata } from 'next';
import { Cookie } from 'lucide-react';
import { TERMS_VERSION } from '@/lib/legal';

export const metadata: Metadata = {
  title: 'Política de Cookies | CasaFarma Angola',
  description: 'Cookies e armazenamento local utilizados pela CasaFarma Angola.',
};

export default function CookiesPage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-text-secondary">
      <header className="space-y-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-brand">
          <Cookie size={14} aria-hidden />
          Documento legal · versão {TERMS_VERSION}
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Política de Cookies</h1>
        <p>
          Cookies são pequenos ficheiros guardados no navegador. A CasaFarma usa apenas os
          mecanismos necessários ao funcionamento seguro da plataforma. Não usamos, nesta
          versão, cookies de publicidade ou de análise de terceiros.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-ink">1. Cookies essenciais</h2>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[560px] border-collapse text-left text-xs">
            <thead className="bg-surface-alt text-text-muted">
              <tr>
                <th className="px-3 py-2 font-semibold">Nome</th>
                <th className="px-3 py-2 font-semibold">Finalidade</th>
                <th className="px-3 py-2 font-semibold">Duração</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-border align-top">
                <td className="px-3 py-2 font-mono text-text-primary">casafarma_session</td>
                <td className="px-3 py-2">
                  Mantém a sessão autenticada, com cookie HTTP-Only e SameSite Lax. Sem ele,
                  não é possível aceder ao painel nem finalizar encomendas.
                </td>
                <td className="px-3 py-2">7 dias</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">2. Armazenamento local (localStorage)</h2>
        <p>
          O carrinho de compras é guardado no armazenamento local do navegador para não perder
          os artigos ao navegar ou recarregar a página. Não é enviado para terceiros e pode ser
          apagado limpando os dados do site no navegador.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">3. Cookies opcionais</h2>
        <p>
          Se forem introduzidas ferramentas de análise ou marketing, será apresentado um pedido
          de consentimento antes da sua ativação. Pode recusar sem perder funcionalidades
          essenciais.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">4. Como gerir</h2>
        <p>
          Pode bloquear ou eliminar cookies nas definições do navegador. Bloquear o cookie de
          sessão impede o login e a utilização da conta. A limpeza do armazenamento local
          esvazia o carrinho.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">5. Contacto</h2>
        <p>
          Para questões sobre cookies ou privacidade, contacte{' '}
          <span className="font-medium text-ink">privacidade@casafarma.ao</span>.
        </p>
      </section>
    </article>
  );
}
