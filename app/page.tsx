import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Navigation */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <span className="w-10 h-10 rounded-2xl bg-emerald-600 text-white font-black text-lg flex items-center justify-center shadow-md">
              CF
            </span>
            <div>
              <span className="text-base font-extrabold text-slate-900 tracking-tight block leading-none">
                CasaFarma
              </span>
              <span className="text-[10px] text-emerald-700 font-bold uppercase tracking-wider">
                Angola • Saúde & Medicamentos
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <Link
              href="/auth/login"
              className="px-4 py-2 text-xs font-bold text-slate-700 hover:text-emerald-700 transition"
            >
              Iniciar Sessão
            </Link>
            <Link
              href="/auth/register-pharmacy"
              className="px-4 py-2 text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl hover:bg-emerald-100 transition"
            >
              Credenciar Farmácia
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 flex flex-col justify-center">
        <div className="text-center max-w-3xl mx-auto space-y-6">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
            <span>🇦🇴</span>
            <span>Marketplace Farmacêutico Regulado em Angola</span>
          </div>

          <h1 className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tight leading-tight">
            Acesso seguro a medicamentos originais com conformidade <span className="text-emerald-600">MINSA</span>.
          </h1>

          <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
            Plataforma digital integrada conectando utentes angolanos a farmácias e distribuidoras formalmente licenciadas pelo <strong>Ministério da Saúde (MINSA/ARMED)</strong> com validação técnica pela <strong>Ordem dos Farmacêuticos de Angola (OFA)</strong>.
          </p>

          <div className="flex flex-col sm:flex-row justify-center gap-3 pt-4">
            <Link
              href="/auth/register"
              className="px-6 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-lg shadow-emerald-600/20 transition"
            >
              Criar Conta de Utente (Cliente) &rarr;
            </Link>
            <Link
              href="/auth/register-pharmacy"
              className="px-6 py-3.5 rounded-2xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-bold text-sm shadow-sm transition"
            >
              Cadastrar Farmácia com Alvará
            </Link>
          </div>
        </div>

        {/* 3 Cartões de Fluxos Multi-Role */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-20">
          
          {/* Card Utente */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-between">
            <div className="space-y-3">
              <span className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-lg">
                🛍️
              </span>
              <h3 className="font-bold text-base text-slate-900">1. Utente / Cliente</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Registo simplificado por e-mail ou número de telefone (+244). Envie receitas médicas digitais e receba os seus medicamentos com garantia de origem em Luanda e demais províncias.
              </p>
            </div>
            <Link
              href="/auth/register"
              className="mt-6 text-xs font-bold text-emerald-700 hover:text-emerald-800 inline-flex items-center"
            >
              Criar conta &rarr;
            </Link>
          </div>

          {/* Card Farmácia */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-between">
            <div className="space-y-3">
              <span className="w-10 h-10 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center font-bold text-lg">
                🏥
              </span>
              <h3 className="font-bold text-base text-slate-900">2. Farmácia & Distribuidor</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Cadastro com exigência obrigatória de Alvará Comercial, Licença Sanitária MINSA e Farmacêutico RT inscrito na OFA. Inicia em estado <strong>PENDING</strong> até homologação do auditor.
              </p>
            </div>
            <Link
              href="/auth/register-pharmacy"
              className="mt-6 text-xs font-bold text-amber-800 hover:text-amber-900 inline-flex items-center"
            >
              Credenciamento Sanitário &rarr;
            </Link>
          </div>

          {/* Card Auditor / Admin */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-between">
            <div className="space-y-3">
              <span className="w-10 h-10 rounded-xl bg-purple-100 text-purple-900 flex items-center justify-center font-bold text-lg">
                ⚖️
              </span>
              <h3 className="font-bold text-base text-slate-900">3. Auditoria & Fiscalização (Admin)</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Portal restrito a inspetores autorizados para validação jurídica de documentos, aprovação de licenças de farmácias e monitorização de receitas médicas controladas.
              </p>
            </div>
            <Link
              href="/auth/login"
              className="mt-6 text-xs font-bold text-purple-700 hover:text-purple-800 inline-flex items-center"
            >
              Portal do Auditor &rarr;
            </Link>
          </div>

        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        © 2026 CasaFarma Angola. Plataforma em conformidade com as diretrizes do Ministério da Saúde da República de Angola (MINSA).
      </footer>
    </div>
  );
}
