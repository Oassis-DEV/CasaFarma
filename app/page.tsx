import Link from "next/link";
import { ArrowRight, Building2, Scale, ShieldCheck, ShoppingBag } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { buttonClasses } from "@/components/ui/Button";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      {/* Navegação */}
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5" aria-label="CasaFarma — início">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-brand text-sm font-bold text-surface">
              CF
            </span>
            <span className="leading-none">
              <span className="block text-base font-bold tracking-tight text-ink">CasaFarma</span>
              <span className="block text-[11px] font-medium uppercase tracking-wider text-brand">
                Angola · Saúde
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-1 sm:gap-2">
            <Link
              href="/auth/login"
              className={buttonClasses({ variant: "ghost", className: "hidden sm:inline-flex" })}
            >
              Iniciar sessão
            </Link>
            <Link
              href="/auth/register-pharmacy"
              className={buttonClasses({ variant: "secondary", className: "hidden md:inline-flex" })}
            >
              Credenciar farmácia
            </Link>
            <Link href="/marketplace" className={buttonClasses({ className: "px-4" })}>
              Explorar
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="mx-auto max-w-3xl space-y-6 text-center">
          <Badge tone="brand" icon={<ShieldCheck size={14} aria-hidden />}>
            Marketplace farmacêutico regulado em Angola
          </Badge>

          <h1 className="text-3xl font-bold leading-tight tracking-tight text-ink sm:text-4xl">
            Acesso seguro a medicamentos originais com conformidade{" "}
            <span className="text-brand">MINSA</span>.
          </h1>

          <p className="mx-auto max-w-2xl text-base leading-relaxed text-text-secondary">
            Plataforma digital que liga utentes angolanos a farmácias e distribuidoras
            formalmente licenciadas pelo{" "}
            <strong className="font-medium text-ink">Ministério da Saúde (MINSA/ARMED)</strong>{" "}
            com validação técnica pela{" "}
            <strong className="font-medium text-ink">
              Ordem dos Farmacêuticos de Angola (OFA)
            </strong>
            .
          </p>

          <div className="flex flex-col justify-center gap-3 pt-2 sm:flex-row">
            <Link href="/marketplace" className={buttonClasses({ size: "lg", className: "gap-2" })}>
              Explorar medicamentos
              <ArrowRight size={18} aria-hidden />
            </Link>
            <Link href="/auth/register" className={buttonClasses({ variant: "secondary", size: "lg" })}>
              Criar conta de utente
            </Link>
          </div>
        </div>

        {/* Fluxos por perfil */}
        <div className="mt-16 grid grid-cols-1 gap-4 sm:mt-20 md:grid-cols-3">
          <RoleCard
            icon={<ShoppingBag size={20} aria-hidden />}
            title="Utente / cliente"
            description="Registo simplificado por e-mail ou telefone (+244). Envie receitas médicas digitais e receba medicamentos com garantia de origem em Luanda e nas restantes províncias."
            href="/auth/register"
            linkLabel="Criar conta"
          />
          <RoleCard
            icon={<Building2 size={20} aria-hidden />}
            title="Farmácia & distribuidor"
            description="Cadastro com Alvará Comercial, Licença Sanitária MINSA e Farmacêutico RT inscrito na OFA. O perfil fica em análise até homologação do auditor."
            href="/auth/register-pharmacy"
            linkLabel="Credenciamento sanitário"
          />
          <RoleCard
            icon={<Scale size={20} aria-hidden />}
            title="Auditoria & fiscalização"
            description="Portal restrito a inspetores autorizados para validação jurídica de documentos, aprovação de licenças e monitorização de receitas controladas."
            href="/auth/login"
            linkLabel="Portal do auditor"
          />
        </div>
      </main>

      <footer className="border-t border-border bg-surface py-6 text-center text-xs text-text-muted">
        <nav aria-label="Informação legal" className="mb-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <Link href="/legal/terms" className="font-medium text-text-secondary hover:text-brand hover:underline">
            Termos e Condições
          </Link>
          <Link href="/legal/privacy" className="font-medium text-text-secondary hover:text-brand hover:underline">
            Privacidade
          </Link>
          <Link href="/legal/cookies" className="font-medium text-text-secondary hover:text-brand hover:underline">
            Cookies
          </Link>
        </nav>
        © 2026 CasaFarma Angola. Plataforma em conformidade com as diretrizes do Ministério da
        Saúde da República de Angola (MINSA).
      </footer>
    </div>
  );
}

function RoleCard({
  icon,
  title,
  description,
  href,
  linkLabel,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  href: string;
  linkLabel: string;
}) {
  return (
    <Card className="flex flex-col justify-between p-6">
      <div className="space-y-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-md bg-brand-tint text-brand">
          {icon}
        </span>
        <h2 className="text-base font-bold text-ink">{title}</h2>
        <p className="text-sm leading-relaxed text-text-secondary">{description}</p>
      </div>
      <Link
        href={href}
        className="mt-6 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand hover:underline"
      >
        {linkLabel}
        <ArrowRight size={16} aria-hidden />
      </Link>
    </Card>
  );
}
