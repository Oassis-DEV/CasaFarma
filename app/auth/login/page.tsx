import type { Metadata } from 'next';
import { connection } from 'next/server';
import { getDemoCredentials } from '@/lib/auth/demoCredentials';
import LoginForm from './LoginForm';

export const metadata: Metadata = {
  title: 'Entrar | CasaFarma Angola',
};

// O modo de demonstração é decidido por ambiente em runtime, por isso a página
// não pode ser congelada no build.
export const instant = false;

export default async function LoginPage() {
  await connection();

  // O servidor consulta a BD para decidir quais contas de demonstração existem.
  // Fora de desenvolvimento, `getDemoCredentials()` devolve `null` e o formulário
  // não apresenta o preenchimento rápido.
  const demoCredentials = await getDemoCredentials();

  return <LoginForm demoCredentials={demoCredentials} />;
}
