import { L, type Labels } from "./labels";

const PH_OFFSET_MS = 8 * 3600_000; // Asia/Manila is UTC+8, no DST

/** Today's date in the Philippines as YYYY-MM-DD. */
export function todayPH(): string {
  return new Date(Date.now() + PH_OFFSET_MS).toISOString().slice(0, 10);
}

export function isValidDateStr(value: string | undefined | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function addDays(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}

/** UTC timestamptz range covering a whole day in Philippine time. */
export function dayRangePH(dateStr: string): { start: string; end: string } {
  return {
    start: `${dateStr}T00:00:00+08:00`,
    end: `${addDays(dateStr, 1)}T00:00:00+08:00`,
  };
}

/**
 * Normalises report params into an inclusive `from..to` range of PH days.
 * `from`/`to` win; the single-day `date` shortcut still works. Missing dates
 * default to today and reversed ranges are swapped, so a bad URL still shows
 * something sensible instead of failing.
 */
export function resolveRange(input: {
  from?: string | null;
  to?: string | null;
  date?: string | null;
}): { from: string; to: string } {
  const from = isValidDateStr(input.from)
    ? input.from
    : isValidDateStr(input.date)
      ? input.date
      : todayPH();
  const to = isValidDateStr(input.to) ? input.to : from;
  return from <= to ? { from, to } : { from: to, to: from };
}

/** Inclusive number of calendar days in a `from..to` range. */
export function daysInRange(from: string, to: string): number {
  const ms = Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`);
  return Math.round(ms / 86_400_000) + 1;
}

function toPH(iso: string): Date {
  return new Date(new Date(iso).getTime() + PH_OFFSET_MS);
}

/** Calendar date (YYYY-MM-DD) of an instant, in Philippine time. */
export function datePH(iso: string): string {
  return toPH(iso).toISOString().slice(0, 10);
}

/** Hour of day (0–23) of an instant, in Philippine time. */
export function hourPH(iso: string): number {
  return toPH(iso).getUTCHours();
}

/** Weekday of a YYYY-MM-DD date, 0 = Sunday … 6 = Saturday. */
export function weekdayOf(dateStr: string): number {
  return new Date(`${dateStr}T00:00:00Z`).getUTCDay();
}

/** e.g. "2:31 PM" in Philippine time. */
export function formatTimePH(iso: string): string {
  const ph = toPH(iso);
  let h = ph.getUTCHours();
  const m = ph.getUTCMinutes();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, "0")} ${ampm}`;
}

/** e.g. "Dis 29, 2:31 PM" in Philippine time. */
export function formatDateTimePH(iso: string, labels: Labels = L): string {
  const ph = toPH(iso);
  return `${labels.months[ph.getUTCMonth()].slice(0, 3)} ${ph.getUTCDate()}, ${formatTimePH(iso)}`;
}

/** e.g. "Dominggo, Disyembre 29, 2026" for a YYYY-MM-DD string. */
export function formatLongDate(dateStr: string, labels: Labels = L): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${labels.days[dt.getUTCDay()]}, ${labels.months[m - 1]} ${d}, ${y}`;
}
