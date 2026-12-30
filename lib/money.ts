/**
 * Money helpers. All arithmetic in the UI is done in integer centavos
 * to avoid floating-point rounding errors. The Postgres function does the
 * authoritative math with numeric(12,2).
 */

export function toCents(value: number | string): number {
  const n = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

/** Centavos -> pesos number (2 decimals), for sending to the server. */
export function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

const pesoFormat = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** e.g. 5550 -> "₱55.50" */
export function formatPeso(cents: number): string {
  const neg = cents < 0;
  const abs = Math.abs(Math.round(cents));
  return `${neg ? "-" : ""}₱${pesoFormat.format(abs / 100)}`;
}
