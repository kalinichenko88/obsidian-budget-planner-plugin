import type { TableCategories, TableNotes, TableRows, CategoryId, TableRow } from './models';
import { generateId } from './helpers/generateId';
import { splitRowCells } from './helpers/splitRowCells';
import { BLOCK_TOP_ID, NO_CATEGORY_ID, NO_CATEGORY_NAME } from './helpers/noCategory';

type ParseReturn = {
  categories: TableCategories;
  rows: TableRows;
  notes: TableNotes;
};

// ponytail: three capital letters pass as a currency code, so `500 MAY` loses
// its word. A list of the ISO codes is the way out if that ever matters.
const CURRENCY = String.raw`(?:[A-Z]{0,3}\p{Sc}|(?!TB[A-D])[A-Z]{3}|(?:usd|eur|[Kk]r|zł|Kč|Ft|[Ll]ei|Rs|руб|р|грн|лв)\.?)`;
const DIGITS = String.raw`(?:(?:\d{1,3}(?:[\s'’]\d{3})+|\d[\d,]*)(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?`;

/** One number, with a sign and a currency before it or a currency after it. */
const AMOUNT_PATTERN = new RegExp(
  String.raw`^([+-]?)\s*${CURRENCY}?\s*([+-]?)\s*(${DIGITS})\s*${CURRENCY}?$`,
  'u'
);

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

  /** `null` for a text that is not one number: a row cannot hold it. */
  protected parseAmount(value: string): number | null {
    if (!value) return 0;

    const match = AMOUNT_PATTERN.exec(value);
    if (!match) return null;

    const [, sign, signAfterCurrency, digits] = match;
    const amount = Number(`${sign}${signAfterCurrency}${digits.replaceAll(/[\s,'’]/g, '')}`);

    return isNaN(amount) ? null : amount;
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

      const cells = splitRowCells(line);
      const amount = this.parseAmount(cells.amount);

      if (!line.includes('|') || amount === null) {
        const notes = this.notes.get(lineAboveId) || [];
        notes.push(line);

        this.notes.set(lineAboveId, notes);
        continue;
      }

      const row: TableRow = {
        id: generateId(),
        checked: this.getCheckboxState(cells.checkbox),
        name: cells.name,
        amount,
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
