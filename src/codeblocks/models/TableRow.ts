import type { RowId } from './RowId';

export type TableRow = {
  id: RowId;
  checked: boolean;
  name: string;
  amount: number;
  /** The amount as the note holds it, with a currency or words. */
  amountText?: string;
  comment: string;
};
