'use client';

// ==============================================================================
// CasaFarma - Barra de Navegação Responsiva (Mobile-First)
// Superfície sólida, sem blur nem sombras; bottom tab bar de 56px no mobile.
// ==============================================================================

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  FileText,
  Home,
  LogOut,
  Package,
  Search,
  ShoppingCart,
  User,
} from 'lucide-react';
import { useCart } from '@/lib/cart/CartContext';
import { logoutAction } from '@/app/actions/auth';
import { buttonClasses } from '@/components/ui/Button';
import { cn } from '@/lib/utils/cn';

export interface MarketplaceNavbarUser {
  fullName: string;
  role: 'CUSTOMER' | 'PHARMACY_OWNER' | 'ADMIN';
  accountHref: string;
}

interface MarketplaceNavbarProps {
  user?: MarketplaceNavbarUser | null;
}

export default function MarketplaceNavbar({ user = null }: MarketplaceNavbarProps) {
  const { totalItems, hasPrescriptionItem } = useCart();
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  // O logotipo representa a página principal do perfil autenticado; para
  // visitantes anónimos continua a apontar para o catálogo público.
  const homeHref = user?.accountHref ?? '/marketplace';
  const loginHref =
    pathname === '/' ? '/auth/login' : `/auth/login?redirect=${encodeURIComponent(pathname)}`;

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border bg-surface print:hidden">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          {/* Marca */}
          <Link
            href={homeHref}
            className="flex shrink-0 items-center gap-2.5"
            aria-label={
              user ? 'CasaFarma — início do seu portal' : 'CasaFarma — início do marketplace'
            }
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-brand text-sm font-bold text-surface">
              CF
            </span>
            <span className="leading-none">
              <span className="block text-base font-bold tracking-tight text-ink">
                CasaFarma
              </span>
              <span className="block text-[11px] font-medium uppercase tracking-wider text-brand">
                Angola · Saúde
              </span>
            </span>
          </Link>

          {/* Busca (desktop) */}
          <Link
            href="/marketplace"
            className="mx-6 hidden h-11 min-w-0 max-w-md flex-1 items-center justify-between gap-3 overflow-hidden rounded-md border border-border bg-surface-alt px-4 text-sm text-text-muted transition-colors hover:border-border-strong lg:flex"
          >
            <span className="flex min-w-0 items-center gap-2">
              <Search size={18} className="shrink-0" aria-hidden />
              <span className="truncate whitespace-nowrap">Buscar medicamento…</span>
            </span>
          </Link>

          {/* Ações */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <Link
              href="/marketplace"
              aria-current={pathname === '/marketplace' ? 'page' : undefined}
              className={cn(
                'hidden min-h-11 items-center rounded-md px-3 text-sm font-medium transition-colors sm:inline-flex',
                pathname === '/marketplace'
                  ? 'bg-brand-tint text-brand'
                  : 'text-text-secondary hover:bg-surface-alt hover:text-ink'
              )}
            >
              Medicamentos
            </Link>

            <Link
              href="/orders"
              aria-current={isActive('/orders') ? 'page' : undefined}
              className={cn(
                'hidden min-h-11 items-center rounded-md px-3 text-sm font-medium transition-colors md:inline-flex',
                isActive('/orders')
                  ? 'bg-brand-tint text-brand'
                  : 'text-text-secondary hover:bg-surface-alt hover:text-ink'
              )}
            >
              Meus Pedidos
            </Link>

            {user ? (
              <>
                <Link
                  href={user.accountHref}
                  aria-label={`Perfil de ${user.fullName}`}
                  className="hidden min-h-11 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-alt hover:text-ink sm:inline-flex"
                >
                  <User size={16} aria-hidden />
                  Perfil
                </Link>

                <form action={logoutAction} className="inline-flex">
                  <button
                    type="submit"
                    aria-label="Terminar sessão"
                    title="Terminar sessão"
                    className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-alt hover:text-ink lg:px-3"
                  >
                    <LogOut size={16} aria-hidden />
                    <span className="hidden sm:inline">Sair</span>
                  </button>
                </form>
              </>
            ) : (
              <Link
                href={loginHref}
                className="hidden min-h-11 items-center rounded-md px-3 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-alt hover:text-ink sm:inline-flex"
              >
                Entrar
              </Link>
            )}

            <Link
              href="/cart"
              className={buttonClasses({
                variant: 'secondary',
                className: 'relative gap-2 px-3',
              })}
              aria-label={`Carrinho com ${totalItems} ${totalItems === 1 ? 'item' : 'itens'}`}
            >
              <ShoppingCart size={18} aria-hidden />
              <span className="hidden text-sm lg:inline">Carrinho</span>
              <span
                aria-hidden
                className="flex h-5 min-w-5 items-center justify-center rounded-sm bg-brand px-1 text-xs font-bold text-surface"
              >
                {totalItems}
              </span>
              {hasPrescriptionItem && (
                <span
                  className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-sm bg-warning-tint text-warning"
                  title="Contém medicamento sujeito a receita médica"
                >
                  <FileText size={11} aria-hidden />
                  <span className="sr-only">Contém medicamento sujeito a receita médica</span>
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* Bottom tab bar (mobile) */}
      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-0 bottom-0 z-40 h-14 border-t border-border bg-surface sm:hidden print:hidden"
      >
        <div className="grid h-full grid-cols-5">
          <TabItem href="/" label="Início" icon={<Home size={20} aria-hidden />} active={pathname === '/'} />
          <TabItem
            href="/marketplace"
            label="Pesquisar"
            icon={<Search size={20} aria-hidden />}
            active={isActive('/marketplace')}
          />
          <TabItem
            href="/orders#receitas"
            label="Receitas"
            icon={<FileText size={20} aria-hidden />}
            active={false}
          />
          <TabItem
            href="/orders"
            label="Pedidos"
            icon={<Package size={20} aria-hidden />}
            active={isActive('/orders')}
          />
          <TabItem
            href={user?.accountHref ?? '/dashboard/customer'}
            label="Perfil"
            icon={<User size={20} aria-hidden />}
            active={isActive('/dashboard')}
          />
        </div>
      </nav>
    </>
  );
}

function TabItem({
  href,
  label,
  icon,
  active,
}: {
  href: string;
  label: string;
  icon: React.ReactNode;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex min-h-11 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors',
        active ? 'text-brand' : 'text-text-muted hover:text-ink'
      )}
    >
      {icon}
      <span>{label}</span>
    </Link>
  );
}
