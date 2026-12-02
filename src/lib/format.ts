export function formatCurrency(amount: number, currency = 'ARS'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0
  try {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(safeAmount)
  } catch {
    return `$ ${safeAmount.toLocaleString('es-AR', { maximumFractionDigits: 2 })}`
  }
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date)
}
