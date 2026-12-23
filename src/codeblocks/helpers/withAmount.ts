import type { TableRow } from '../models';

/**
 * Gives the row a new amount. The text of the old amount goes, except when the
 * amount is again the one that `start`, the row at the start of the edit, had:
 * Escape puts that one back.
 */
export function withAmount(row: TableRow, amount: number, start: TableRow): TableRow {
  return { ...row, amount, amountText: amount === start.amount ? start.amountText : undefined };
}
