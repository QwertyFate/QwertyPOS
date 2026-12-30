/**
 * Tiny CSV helpers for the export routes.
 * - UTF-8 BOM so Excel opens Cebuano names and ₱ symbols correctly.
 * - CRLF line endings (RFC 4180).
 * - Cells with commas, quotes or newlines are quoted and quotes doubled.
 * - Text cells that start with =, +, - or @ are prefixed with an apostrophe so
 *   a spreadsheet cannot evaluate them as formulas (plain numbers are kept).
 */

const FORMULA_START = /^[=+\-@\t\r]/;
const PLAIN_NUMBER = /^-?\d+(\.\d+)?$/;

export function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (FORMULA_START.test(s) && !PLAIN_NUMBER.test(s)) s = `'${s}`;
  if (/[",\r\n]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function csvLine(cells: readonly unknown[]): string {
  return cells.map(csvCell).join(",");
}

/** One CSV table (header row first) without a BOM; blocks can be joined. */
export function csvBlock(
  header: readonly unknown[],
  rows: readonly (readonly unknown[])[],
): string {
  const lines = [csvLine(header), ...rows.map(csvLine)];
  return `${lines.join("\r\n")}\r\n`;
}

/** A standalone CSV document (header row first) prefixed with a UTF-8 BOM. */
export function toCsv(
  header: readonly unknown[],
  rows: readonly (readonly unknown[])[],
): string {
  return `\uFEFF${csvBlock(header, rows)}`;
}
