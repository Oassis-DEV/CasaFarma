import type { Metadata } from 'next';
import { Scale } from 'lucide-react';
import { TERMS_VERSION } from '@/lib/legal';

export const metadata: Metadata = {
  title: 'Termos e Condições | CasaFarma Angola',
  description: 'Termos de utilização da plataforma CasaFarma Angola.',
};

export default function TermsPage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-text-secondary">
      <header className="space-y-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-brand">
          <Scale size={14} aria-hidden />
          Documento legal · versão {TERMS_VERSION}
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Termos e Condições</h1>
        <p>
          Estes Termos regulam o acesso e a utilização da plataforma CasaFarma Angola
          (“CasaFarma”), que liga utentes a farmácias licenciadas em Angola e permite a
          encomenda e entrega de medicamentos.
        </p>
      </header>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">1. Objeto e âmbito</h2>
        <p>
          A CasaFarma é um marketplace tecnológico. A dispensa de medicamentos é realizada
          por farmácias licenciadas pelo MINSA/ARMED e sujeitas à supervisão de um responsável
          técnico inscrito na Ordem dos Farmacêuticos de Angola (OFA). A CasaFarma não
          substitui aconselhamento médico, diagnóstico ou prescrição.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">2. Elegibilidade e conta</h2>
        <p>
          O registo destina-se a maiores de 18 anos com capacidade legal. O utilizador deve
          fornecer dados verdadeiros, completos e atualizados, manter a confidencialidade da
          palavra-passe e comunicar imediatamente qualquer acesso não autorizado. Uma conta é
          pessoal e não pode ser cedida a terceiros.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">3. Medicamentos e receitas médicas</h2>
        <p>
          Medicamentos sujeitos a receita médica só são dispensados após validação por um
          profissional habilitado da farmácia. A receita submetida deve ser legível, válida e
          corresponder ao medicamento encomendado. A farmácia pode recusar a dispensa quando
          existam dúvidas clínicas, regulatórias ou sobre a autenticidade do documento.
        </p>
        <p>
          A automedicação é desaconselhada. Em caso de reação adversa, contacte imediatamente
          um profissional de saúde ou os serviços de urgência.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">4. Encomendas, preços e pagamentos</h2>
        <p>
          Os preços, taxas de entrega e disponibilidade são apresentados antes da confirmação.
          A encomenda só é considerada aceite após confirmação da farmácia e, quando aplicável,
          da validação da receita. Os meios de pagamento disponíveis são indicados no checkout;
          os pagamentos simulados de demonstração não constituem cobrança real.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">5. Entrega</h2>
        <p>
          A entrega é efetuada por estafetas ou parceiros logísticos na província e município
          indicados. O utente deve fornecer um endereço completo e um contacto telefónico
          válido. Pode ser exigida prova de entrega e documento de identificação.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">6. Cancelamentos e reembolsos</h2>
        <p>
          O utente pode cancelar enquanto a encomenda não estiver concluída, nos limites
          indicados na plataforma. Encomendas pagas e canceladas são reembolsadas pelo mesmo
          meio de pagamento, quando aplicável. Medicamentos já dispensados podem não ser
          elegíveis para devolução por razões sanitárias.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">7. Conduta e utilização proibida</h2>
        <p>
          É proibido tentar aceder a contas alheias, contornar controlos de segurança,
          submeter receitas falsas, revender medicamentos sem autorização ou utilizar a
          plataforma para fins ilícitos. O incumprimento pode levar à suspensão da conta e à
          comunicação às autoridades competentes.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">8. Responsabilidade</h2>
        <p>
          A CasaFarma responde pela disponibilidade e segurança da plataforma nos termos da
          lei. A responsabilidade clínica e a dispensa cabem à farmácia e ao seu responsável
          técnico. A plataforma não garante a adequação de um medicamento a uma condição
          clínica concreta sem avaliação profissional.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">9. Suspensão e alterações</h2>
        <p>
          Podemos suspender ou encerrar contas que violem estes Termos. Alterações relevantes
          são comunicadas na plataforma; o uso continuado após a atualização constitui aceitação
          da nova versão.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">10. Lei aplicável e contacto</h2>
        <p>
          Estes Termos regem-se pela lei angolana. Para questões contratuais ou reclamações,
          contacte <span className="font-medium text-ink">apoio@casafarma.ao</span>. Para
          questões de privacidade, consulte a Política de Privacidade.
        </p>
      </section>
    </article>
  );
}
