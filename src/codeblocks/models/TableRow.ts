import type { RowId } from './RowId';

export type TableRow = {
  id: RowId;
  checked: boolean;
  name: string;
  amount: number;
  /** The amount as the note holds it, with a currency or words. It goes when `amount` changes. */
  amountText?: string;
  comment: string;
};
