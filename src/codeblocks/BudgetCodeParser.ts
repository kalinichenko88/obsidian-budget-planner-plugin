import type { TableCategories, TableNotes, TableRows, CategoryId, TableRow } from './models';
import { generateId } from './helpers/generateId';
import { splitRowCells } from './helpers/splitRowCells';
import { BLOCK_TOP_ID, NO_CATEGORY_ID, NO_CATEGORY_NAME } from './helpers/noCategory';

type ParseReturn = {
  categories: TableCategories;
  rows: TableRows;
  notes: TableNotes;
};

export class BudgetCodeParser {
  protected readonly rawData: string[];
  protected readonly categories: TableCategories;
  protected readonly rows: TableRows;
  protected readonly notes: TableNotes;

  constructor(code: string) {
    this.rawData = code.split(/\r?\n/);
    this.categories = new Map();
    this.rows = new Map();
    this.notes = new Map();
  }

  protected isCategoryRow(line: string): boolean {
    return line.endsWith(':') && !line.startsWith('\t');
  }

  protected getCheckboxState(cell: string): boolean {
    return cell === '[x]' || cell === '[X]';
  }

  // Reads the first number of the text. The rules are in docs/features.md and do
  // not follow the language of the app: a synced note keeps its totals.
  protected parseAmount(text: string): number {
    // `toString()` gives this form for a very large or a very small number.
    if (/^-?\d(\.\d+)?e[+-]\d+$/.test(text)) {
      const exponential = Number(text);

      return Number.isFinite(exponential) ? exponential : 0;
    }

    // A leading dot or comma starts the number, unless it ends a currency, as in
    // `Rs.500`, `S/.500` or `₨.500`.
    // The first group is the character before that dot: iOS has no lookbehind.
    const first = /\d|(^|[^\p{L}\p{M}₨/.,])[.,]\d/u.exec(text);

    if (!first) {
      return 0;
    }

    const start = first.index + (first[1]?.length ?? 0);

    // A space or an apostrophe is part of the number only between a digit and
    // three digits, and not after a `.` or a `,` of the number.
    const match =
      /^(?:[.,][\d.,]*|\d+(?:[\s'’]\d{3}(?!\d))*(?:[.,][\d.,]*)?)/u.exec(text.slice(start))?.[0] ??
      '';

    const number = match.replaceAll(/[\s'’]/g, '').replace(/[.,]+$/, '');
    const separators = number.match(/[.,]/g) ?? [];
    const last = separators.at(-1);
    // One dot is always decimal: the table writes `1.125` itself.
    const isGrouping =
      separators.every((separator) => {
        return separator === last;
      }) &&
      (separators.length > 1 || /^[1-9]\d{0,2},\d{3}$/.test(number));
    const decimalAt = last && !isGrouping ? number.lastIndexOf(last) : number.length;
    const whole = number.slice(0, decimalAt).replaceAll(/[.,]/g, '');
    const amount = Number(`${whole}.${number.slice(decimalAt + 1)}`);
    // A hyphen between two letters is part of a word, as in `Wi-Fi 30`.
    const isNegative = /−|(^|[^\p{L}\p{M}])-|-(?!\p{L})/u.test(text.slice(0, start));

    if (!Number.isFinite(amount)) {
      return 0;
    }

    return isNegative ? -amount : amount;
  }

  public parse(): ParseReturn {
    let categoryId: CategoryId = NO_CATEGORY_ID;
    let lineAboveId = BLOCK_TOP_ID;

    for (const line of this.rawData) {
      if (!line.trim()) {
        continue;
      }

      if (this.isCategoryRow(line)) {
        categoryId = generateId();
        this.categories.set(categoryId, line.replace(/:$/, ''));
        lineAboveId = categoryId;
        continue;
      }

      if (!line.includes('|')) {
        const notes = this.notes.get(lineAboveId) || [];
        notes.push(line);

        this.notes.set(lineAboveId, notes);
        continue;
      }

      const cells = splitRowCells(line);

      const row: TableRow = {
        id: generateId(),
        checked: this.getCheckboxState(cells.checkbox),
        name: cells.name,
        amount: this.parseAmount(cells.amount),
        amountText: cells.amount,
        comment: cells.comment,
      };

      // Rows above the first category line form a group of their own. It is
      // set before any category, so it stays the first entry.
      if (categoryId === NO_CATEGORY_ID) {
        this.categories.set(NO_CATEGORY_ID, NO_CATEGORY_NAME);
      }

      const rows = this.rows.get(categoryId) || [];
      rows.push(row);

      this.rows.set(categoryId, rows);
      lineAboveId = row.id;
    }

    return {
      categories: this.categories,
      rows: this.rows,
      notes: this.notes,
    };
  }
}
