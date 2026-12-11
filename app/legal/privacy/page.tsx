import type { Metadata } from 'next';
import { ShieldCheck } from 'lucide-react';
import { PRIVACY_EMAIL, TERMS_VERSION } from '@/lib/legal';

export const metadata: Metadata = {
  title: 'Política de Privacidade | CasaFarma Angola',
  description:
    'Como a CasaFarma Angola recolhe, utiliza, conserva e protege dados pessoais, incluindo receitas médicas.',
};

export default function PrivacyPage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-text-secondary">
      <header className="space-y-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-brand">
          <ShieldCheck size={14} aria-hidden />
          Documento legal · versão {TERMS_VERSION}
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Política de Privacidade</h1>
        <p>
          Esta Política explica que dados pessoais a CasaFarma Angola trata, porquê, durante
          quanto tempo e como pode exercer os seus direitos. Aplicam-se as regras de proteção
          de dados aplicáveis em Angola.
        </p>
      </header>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">1. Responsável pelo tratamento</h2>
        <p>
          O responsável é a entidade operadora da CasaFarma Angola. Contacto do encarregado de
          proteção de dados:{' '}
          <a href={`mailto:${PRIVACY_EMAIL}`} className="font-medium text-brand hover:underline">
            {PRIVACY_EMAIL}
          </a>
          .
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">2. Dados que tratamos</h2>
        <ul className="list-inside list-disc space-y-1">
          <li>Identificação e contacto: nome, e-mail, telefone, NIF e morada.</li>
          <li>Conta: palavra-passe protegida por hash, papel, estado e consentimentos.</li>
          <li>Encomendas: produtos, valores, farmácia, estado, entrega e comprovativos.</li>
          <li>
            Saúde: receita médica e informação clínica estritamente necessária à validação e
            dispensa.
          </li>
          <li>Localização: província, município, bairro e endereço de entrega.</li>
          <li>Pagamentos: método, estado e referências; não guardamos dados completos de cartão.</li>
          <li>Técnicos: registos de segurança, sessões, auditoria e prevenção de abuso.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">3. Finalidades e fundamentos</h2>
        <ul className="list-inside list-disc space-y-1">
          <li>Gerir a conta e prestar o serviço — execução do contrato.</li>
          <li>Validar receitas e cumprir regras sanitárias — obrigação legal e interesse público.</li>
          <li>Processar encomendas, entregas e reembolsos — execução do contrato.</li>
          <li>Prevenir fraude, abuso e acessos não autorizados — interesse legítimo e segurança.</li>
          <li>Comunicar alterações e dar apoio — execução do contrato e interesse legítimo.</li>
          <li>Marketing opcional — apenas com consentimento, revogável a qualquer momento.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">4. Receitas médicas e dados de saúde</h2>
        <p>
          A receita é tratada como dado sensível. O acesso é limitado ao utente, à farmácia
          responsável pela encomenda e aos auditores autorizados. A receita não é utilizada
          para marketing nem partilhada com terceiros sem base legal. O documento é conservado
          pelo período exigido pelas normas sanitárias e fiscais aplicáveis.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">5. Com quem partilhamos</h2>
        <p>
          Partilhamos o mínimo necessário com: farmácias licenciadas e responsáveis técnicos;
          estafetas e parceiros logísticos; prestadores de pagamento; alojamento e segurança;
          autoridades sanitárias, fiscais ou judiciais quando legalmente exigido. Os
          prestadores estão contratualmente obrigados a confidencialidade e segurança.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">6. Conservação</h2>
        <p>
          Conservamos os dados enquanto a conta estiver ativa e pelo período necessário às
          finalidades e obrigações legais. Indicativamente: conta e encomendas até 5 anos após
          a última atividade; registos fiscais e de dispensa pelo prazo legal aplicável;
          registos de segurança até 12 meses; documentos de farmácia enquanto durar o
          credenciamento e os prazos de auditoria. Após o prazo, os dados são eliminados ou
          anonimizados.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">7. Segurança</h2>
        <p>
          Aplicamos medidas técnicas e organizativas, incluindo palavras-passe com hash,
          sessões assinadas e revogáveis, controlo de acesso por papel, registo de auditoria,
          limitação de tentativas e cifra em trânsito. Nenhum sistema é totalmente imune;
          comunicaremos incidentes relevantes às autoridades e titulares quando exigido.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">8. Os seus direitos</h2>
        <p>
          Pode pedir acesso, retificação, eliminação, limitação, oposição e portabilidade, bem
          como retirar consentimentos. Envie o pedido para{' '}
          <a href={`mailto:${PRIVACY_EMAIL}`} className="font-medium text-brand hover:underline">
            {PRIVACY_EMAIL}
          </a>
          . Responderemos no prazo legal. Alguns pedidos podem ser recusados quando exista
          obrigação legal de conservação, designadamente sanitária ou fiscal. Pode também
          reclamar junto da autoridade de proteção de dados competente.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">9. Cookies</h2>
        <p>
          Utilizamos cookies essenciais ao funcionamento da sessão e do carrinho. Consulte a
          Política de Cookies para detalhes e gestão de preferências.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">10. Alterações</h2>
        <p>
          Podemos atualizar esta Política. A versão em vigor e a data de atualização são
          apresentadas nesta página; alterações materiais serão comunicadas na plataforma.
        </p>
      </section>
    </article>
  );
}
