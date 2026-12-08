// ==============================================================================
// CasaFarma - Formatação de Valores (Angola)
// Moeda em Kwanzas (AOA/Kz), datas dd/mm/aaaa e números tabulares.
// ==============================================================================

const kzFormatter = new Intl.NumberFormat('pt-AO', {
  style: 'currency',
  currency: 'AOA',
  currencyDisplay: 'narrowSymbol',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const dateFormatter = new Intl.DateTimeFormat('pt-AO', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

/** Formata um valor em Kwanzas, ex.: 1500 → "1 500,00 Kz". */
export function formatKz(value: number): string {
  return kzFormatter.format(value);
}

/** Formata uma data como dd/mm/aaaa. */
export function formatDate(value?: Date | string | null): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return dateFormatter.format(date);
}

/** Formata uma quantidade inteira com separador de milhares. */
export function formatQuantity(value: number): string {
  return new Intl.NumberFormat('pt-AO', { maximumFractionDigits: 0 }).format(value);
}
