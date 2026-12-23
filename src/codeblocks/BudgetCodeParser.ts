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

  protected parseAmount(text: string): number {
    // `toString()` gives this form for a very large or a very small number.
    const isExponentForm = /^-?\d(\.\d+)?e[+-]\d+$/.test(text);
    const amount = isExponentForm ? Number(text) : parseFloat(text.replaceAll(/[^\d.-]/g, ''));

    return Number.isFinite(amount) ? amount : 0;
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
