export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(amount);
}

export function formatDate(isoDate: string): string {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.slice(0, 10).split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

/** Ritorna la data odierna in formato ISO YYYY-MM-DD (per default nei form). */
export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Mese corrente in formato YYYY-MM (per i budget mensili). */
export function currentMonthKey(): string {
  return new Date().toISOString().slice(0, 7);
}

/** Etichetta leggibile di un mese YYYY-MM, es. "luglio 2026". */
export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-');
  if (!y || !m) return monthKey;
  const d = new Date(Number(y), Number(m) - 1, 1);
  return d.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
}

export function frequencyLabel(frequency: string): string {
  switch (frequency) {
    case 'weekly':
      return 'Settimanale';
    case 'monthly':
      return 'Mensile';
    case 'yearly':
      return 'Annuale';
    case 'custom':
      return 'Personalizzata';
    default:
      return frequency;
  }
}

export function executionStatusLabel(status: string): string {
  switch (status) {
    case 'pending':
      return 'In attesa';
    case 'paid':
      return 'Pagato';
    case 'skipped':
      return 'Saltato';
    default:
      return status;
  }
}
