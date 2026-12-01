/**
 * Utilidades para cálculo monetario exacto y formateo sin errores de coma flotante.
 */

export function centsToDecimalString(cents: number): string {
  const isNegative = cents < 0;
  const abs = Math.abs(cents);
  const units = Math.floor(abs / 100);
  const decimals = abs % 100;
  const decStr = decimals < 10 ? `0${decimals}` : `${decimals}`;
  return `${isNegative ? '-' : ''}${units}.${decStr}`;
}

export function parseAmountToCents(amountInput: string | number, decimalSeparator: ',' | '.' = '.'): number {
  if (typeof amountInput === 'number') {
    return Math.round(amountInput * 100);
  }

  if (!amountInput) return 0;
  
  let clean = amountInput.trim();
  // Quitar símbolos de divisa o espacios
  clean = clean.replace(/[€$£]/g, '').trim();

  if (decimalSeparator === ',') {
    // Si la coma es decimal: 1.250,50 -> quitamos puntos de miles y cambiamos coma por punto
    clean = clean.replace(/\./g, '').replace(',', '.');
  } else {
    // Si el punto es decimal: 1,250.50 -> quitamos comas de miles
    clean = clean.replace(/,/g, '');
  }

  const parsed = parseFloat(clean);
  if (isNaN(parsed)) return 0;
  return Math.round(parsed * 100);
}

export function formatCurrency(cents: number, locale = 'es-ES', currency = 'EUR'): string {
  const value = cents / 100;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function sumCents(centsList: number[]): number {
  return centsList.reduce((acc, curr) => acc + curr, 0);
}
