import { expect, test, describe } from 'vitest';

import type { TableRow, TableStoreValues } from '@/codeblocks/models';
import { formatBudget } from '@/codeblocks/BudgetCodeFormatter';
import { BudgetCodeParser } from '@/codeblocks/BudgetCodeParser';
import { NO_CATEGORY_ID, NO_CATEGORY_NAME } from '@/codeblocks/helpers/noCategory';

describe('formatBudget', () => {
  describe('format', () => {
    test('should format empty table store values', () => {
      const tableStoreValues: TableStoreValues = {
        categories: new Map(),
        rows: new Map(),
      };

      const result = formatBudget(tableStoreValues);

      expect(result).toBe('```budget\n```');
    });

    test('should format table with categories only', () => {
      const categories = new Map();
      categories.set('cat1', 'Income');
      categories.set('cat2', 'Expenses');

      const tableStoreValues: TableStoreValues = {
        categories,
        rows: new Map(),
      };

      const result = formatBudget(tableStoreValues);

      expect(result).toBe('```budget\nIncome:\nExpenses:\n```');
    });

    test('should format table with categories and rows', () => {
      const categories = new Map();
      categories.set('cat1', 'Income');
      categories.set('cat2', 'Expenses');

      const rows = new Map();
      rows.set('cat1', [
        {
          id: 'row1',
          checked: false,
          name: 'Salary',
          amount: 5000,
          comment: 'Monthly',
        },
        {
          id: 'row2',
          checked: true,
          name: 'Bonus',
          amount: 1000,
          comment: 'Quarterly',
        },
      ]);
      rows.set('cat2', [
        {
          id: 'row3',
          checked: false,
          name: 'Rent',
          amount: 1500,
          comment: 'Housing',
        },
      ]);

      const tableStoreValues: TableStoreValues = {
        categories,
        rows,
      };

      const result = formatBudget(tableStoreValues);

      const expected = `\`\`\`budget
Income:
\t[ ] | Salary | 5000 | Monthly
\t[x] | Bonus  | 1000 | Quarterly
Expenses:
\t[ ] | Rent   | 1500 | Housing
\`\`\``;

      expect(result).toBe(expected);
    });

    test('should handle empty rows arrays', () => {
      const categories = new Map();
      categories.set('cat1', 'Income');
      categories.set('cat2', 'Expenses');

      const rows = new Map();
      rows.set('cat1', []);
      rows.set('cat2', []);

      const tableStoreValues: TableStoreValues = {
        categories,
        rows,
      };

      const result = formatBudget(tableStoreValues);

      expect(result).toBe('```budget\nIncome:\nExpenses:\n```');
    });

    test('should handle missing rows for categories', () => {
      const categories = new Map();
      categories.set('cat1', 'Income');
      categories.set('cat2', 'Expenses');

      const rows = new Map();
      rows.set('cat1', [
        {
          id: 'row1',
          checked: false,
          name: 'Salary',
          amount: 5000,
          comment: 'Monthly',
        },
      ]);
      // cat2 has no rows

      const tableStoreValues: TableStoreValues = {
        categories,
        rows,
      };

      const result = formatBudget(tableStoreValues);

      const expected = `\`\`\`budget
Income:
\t[ ] | Salary | 5000 | Monthly
Expenses:
\`\`\``;

      expect(result).toBe(expected);
    });

    test('should align columns properly with different lengths', () => {
      const categories = new Map();
      categories.set('cat1', 'Income');

      const rows = new Map();
      rows.set('cat1', [
        {
          id: 'row1',
          checked: false,
          name: 'Short',
          amount: 100,
          comment: 'Test',
        },
        {
          id: 'row2',
          checked: true,
          name: 'Very Long Name That Exceeds Others',
          amount: 999_999,
          comment: 'Long Comment',
        },
        {
          id: 'row3',
          checked: false,
          name: 'Medium',
          amount: 5000,
          comment: '',
        },
      ]);

      const tableStoreValues: TableStoreValues = {
        categories,
        rows,
      };

      const result = formatBudget(tableStoreValues);

      const expected = `\`\`\`budget
Income:
\t[ ] | Short                              | 100    | Test
\t[x] | Very Long Name That Exceeds Others | 999999 | Long Comment
\t[ ] | Medium                             | 5000
\`\`\``;

      expect(result).toBe(expected);
    });

    test.each([
      ['zero', 0, '\t[ ] | Item | 0'],
      ['decimal', 12.99, '\t[ ] | Item | 12.99'],
      ['negative', -1500, '\t[ ] | Item | -1500'],
    ])('should write a %s amount as it is', (_kind, amount, line) => {
      const result = formatBudget({
        categories: new Map([['cat1', 'Food']]),
        rows: new Map([
          ['cat1', [{ id: 'r1', checked: false, name: 'Item', amount, comment: '' }]],
        ]),
      });

      expect(result).toBe(`\`\`\`budget\nFood:\n${line}\n\`\`\``);
    });

    test('should keep a row with an empty name', () => {
      const categories = new Map();
      categories.set('cat1', 'Test');

      const rows = new Map();
      rows.set('cat1', [
        {
          id: 'row1',
          checked: false,
          name: '',
          amount: 100,
          comment: 'Empty name',
        },
        {
          id: 'row2',
          checked: true,
          name: 'Valid Row',
          amount: 200,
          comment: 'Valid',
        },
      ]);

      const tableStoreValues: TableStoreValues = {
        categories,
        rows,
      };

      const result = formatBudget(tableStoreValues);

      const expected = `\`\`\`budget
Test:
\t[ ] |           | 100 | Empty name
\t[x] | Valid Row | 200 | Valid
\`\`\``;

      expect(result).toBe(expected);
    });

    test('should keep rows with empty name and zero amount (amount formats as "0")', () => {
      const categories = new Map();
      categories.set('cat1', 'Test');

      const rows = new Map();
      rows.set('cat1', [
        { id: 'row1', checked: false, name: '', amount: 0, comment: '' },
        { id: 'row2', checked: false, name: 'Keep', amount: 500, comment: '' },
      ]);

      const tableStoreValues: TableStoreValues = { categories, rows };
      const result = formatBudget(tableStoreValues);

      // amount: 0 formats as "0" (truthy string), so the skip condition
      // (!parsed.name && !parsed.amount) is false — row is kept
      const expected = `\`\`\`budget
Test:
\t[ ] |      | 0
\t[ ] | Keep | 500
\`\`\``;
      expect(result).toBe(expected);
    });
  });

  describe('round-trip: category names with colons', () => {
    test('should not produce double colons for category name ending with colon', () => {
      const categories = new Map();
      categories.set('cat1', 'Time:');

      const tableStoreValues: TableStoreValues = {
        categories,
        rows: new Map([['cat1', []]]),
      };

      const result = formatBudget(tableStoreValues);

      expect(result).not.toContain('::');
      expect(result).toContain('Time:');
    });

    test.each(['```Food', ' ```Food', '`````Food', '``` ```Food'])(
      'should not let the category name "%s" close the block',
      (name) => {
        const result = formatBudget({ categories: new Map([['cat1', name]]), rows: new Map() });

        expect(result).toBe('```budget\nFood:\n```');
      }
    );

    test('should preserve category name with colon in the middle', () => {
      const categories = new Map();
      categories.set('cat1', 'Food: Weekly');

      const tableStoreValues: TableStoreValues = {
        categories,
        rows: new Map([['cat1', []]]),
      };

      const result = formatBudget(tableStoreValues);

      expect(result).toContain('Food: Weekly:');
      expect(result).not.toContain('Food: Weekly::');
    });
  });

  describe('markdown comments', () => {
    test('should round-trip an aliased wikilink', () => {
      const inner = 'Trip:\n\t[x] | Hotel | 1500 | [[Trip/Rome|Rome]]';

      const result = formatBudget(new BudgetCodeParser(inner).parse());

      expect(result).toBe('```budget\nTrip:\n\t[x] | Hotel | 1500 | [[Trip/Rome|Rome]]\n```');
    });

    test('should round-trip a comment with several pipes', () => {
      const inner = 'Trip:\n\t[ ] | Flight | 300 | a | b | c';

      const result = formatBudget(new BudgetCodeParser(inner).parse());

      expect(result).toBe('```budget\nTrip:\n\t[ ] | Flight | 300 | a | b | c\n```');
    });

    test('should not pad columns based on comment length', () => {
      const inner = 'Trip:\n\t[x] | A | 1 | [[very/long/note/path|x]]\n\t[ ] | BB | 22';

      const result = formatBudget(new BudgetCodeParser(inner).parse());

      expect(result).toBe(
        '```budget\nTrip:\n\t[x] | A  | 1  | [[very/long/note/path|x]]\n\t[ ] | BB | 22\n```'
      );
    });
  });

  describe('rows with no category line', () => {
    const fenced = (inner: string): string => {
      return `\`\`\`budget\n${inner}\n\`\`\``;
    };

    test('should write no category line for a block without one', () => {
      const inner = '\t[ ] | Spotify | 4.99\n\t[ ] | Youtube | 16.99';

      expect(formatBudget(new BudgetCodeParser(inner).parse())).toBe(fenced(inner));
    });

    test('should keep the rows above the first category line', () => {
      const inner = '\t[ ] | Rent      | 500\nFood:\n\t[ ] | Groceries | 300';

      expect(formatBudget(new BudgetCodeParser(inner).parse())).toBe(fenced(inner));
    });

    test('should drop the no-category-name line that an earlier version wrote', () => {
      const inner = `${NO_CATEGORY_NAME}:\n\t[ ] | Spotify | 4.99`;

      expect(formatBudget(new BudgetCodeParser(inner).parse())).toBe(
        fenced('\t[ ] | Spotify | 4.99')
      );
    });

    test('should write the name of a renamed group', () => {
      const parsed = new BudgetCodeParser('\t[ ] | Spotify | 4.99').parse();
      parsed.categories.set(NO_CATEGORY_ID, 'Subscriptions');

      expect(formatBudget(parsed)).toBe(fenced('Subscriptions:\n\t[ ] | Spotify | 4.99'));
    });

    test('should write the line of the group when a category comes before it', () => {
      const parsed = new BudgetCodeParser('\t[ ] | Spotify | 4.99\nFood:').parse();
      const moved: TableStoreValues = {
        categories: new Map([...parsed.categories].reverse()),
        rows: parsed.rows,
      };

      expect(formatBudget(moved)).toBe(
        fenced(`Food:\n${NO_CATEGORY_NAME}:\n\t[ ] | Spotify | 4.99`)
      );
    });

    test('should write nothing for the group when it has no rows left', () => {
      const emptied: TableStoreValues = {
        categories: new Map([
          [NO_CATEGORY_ID, NO_CATEGORY_NAME],
          ['food', 'Food'],
        ]),
        rows: new Map([[NO_CATEGORY_ID, []]]),
      };

      expect(formatBudget(emptied)).toBe(fenced('Food:'));
    });
  });

  describe('lines that are neither a row nor a category', () => {
    test.each([
      ['between two rows', 'Food:\n\t[ ] | Milk | 2\nprose line\n\t[ ] | Eggs | 3'],
      ['below a category line', 'Food:\nprose line\n\t[ ] | Milk | 2'],
      ['at the end of a category', 'Food:\n\t[ ] | Milk | 2\nprose line\nTrips:'],
      ['above the first category', 'prose line\nFood:\n\t[ ] | Milk | 2'],
      ['above the first row of a block with no category', 'prose line\n\t[ ] | Milk | 2'],
      ['in a block with nothing else', 'prose line'],
      ['with its own indent, order and trailing spaces', 'Food:\n\t- one:\n    - two  \n# three'],
    ])('should keep a line %s', (_place, inner) => {
      expect(formatBudget(new BudgetCodeParser(inner).parse())).toBe(
        `\`\`\`budget\n${inner}\n\`\`\``
      );
    });

    test('should keep a line above everything at the top when the categories move', () => {
      const parsed = new BudgetCodeParser('prose line\n\t[ ] | Milk | 2\nFood:').parse();
      const categories = new Map([...parsed.categories].reverse());

      expect(formatBudget({ ...parsed, categories })).toBe(
        `\`\`\`budget\nprose line\nFood:\n${NO_CATEGORY_NAME}:\n\t[ ] | Milk | 2\n\`\`\``
      );
    });
  });

  describe('text of an amount', () => {
    test.each(['$1,234.56', '500 rub', '12,50', 'TBD', 'until May 2026', '1.200.000'])(
      'should write "%s" back as it is',
      (text) => {
        const inner = `Home:\n\t[ ] | Rent | ${text} | note`;

        expect(formatBudget(new BudgetCodeParser(inner).parse())).toBe(
          `\`\`\`budget\n${inner}\n\`\`\``
        );
      }
    );

    test('should write the number after an edit, and the text again after Escape', () => {
      const parsed = new BudgetCodeParser('Home:\n\t[ ] | Rent | TBD').parse();
      const withAmount = (amount: number): TableStoreValues => {
        const rows = [...parsed.rows].map(([id, group]): [string, TableRow[]] => {
          return [id, group.map((row): TableRow => ({ ...row, amount }))];
        });

        return { ...parsed, rows: new Map(rows) };
      };

      expect(formatBudget(withAmount(700))).toContain('| Rent | 700\n');
      // Escape puts the first value back.
      expect(formatBudget(withAmount(0))).toContain('| Rent | TBD\n');
    });
  });

  describe('pipes in the name column', () => {
    const tripWith = (name: string): TableStoreValues => ({
      categories: new Map([['c1', 'Trip']]),
      rows: new Map([['c1', [{ id: 'r1', checked: true, name, amount: 1500, comment: '' }]]]),
    });

    test('should escape a pipe typed into the name', () => {
      const result = formatBudget(tripWith('[[Trip/Rome|Rome]]'));

      expect(result).toBe('```budget\nTrip:\n\t[x] | [[Trip/Rome\\|Rome]] | 1500\n```');
    });

    test('should round-trip the name and keep the amount intact', () => {
      // The bug: the amount used to come back as 0 because `Rome]]` was read
      // as the amount cell.
      const once = formatBudget(tripWith('[[Trip/Rome|Rome]]'));
      const inner = once.replace(/^```budget\n/, '').replace(/\n```$/, '');

      const parsed = new BudgetCodeParser(inner).parse();
      const row = [...parsed.rows.values()][0][0];

      expect(row.name).toBe('[[Trip/Rome|Rome]]');
      expect(row.amount).toBe(1500);
      expect(formatBudget(parsed)).toBe(once);
    });
  });
});
