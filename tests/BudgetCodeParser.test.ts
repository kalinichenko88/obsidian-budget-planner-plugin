import { expect, test, describe } from 'vitest';

import type { TableRow } from '@/codeblocks/models';
import { BudgetCodeParser } from '@/codeblocks/BudgetCodeParser';
import { NO_CATEGORY_ID, NO_CATEGORY_NAME } from '@/codeblocks/helpers/noCategory';

describe('BudgetCodeParser', () => {
  test('should parse empty code', () => {
    const parser = new BudgetCodeParser('');
    const result = parser.parse();

    expect(result.categories.size).toBe(0);
    expect(result.rows.size).toBe(0);
  });

  test('should parse code with categories only', () => {
    const code = 'Income:\nExpenses:';
    const parser = new BudgetCodeParser(code);
    const result = parser.parse();
    const categoryIds = Array.from(result.categories.keys());

    expect(result.categories.size).toBe(2);
    expect(result.categories.get(categoryIds[0])).toBe('Income');
    expect(result.categories.get(categoryIds[1])).toBe('Expenses');
    expect(result.rows.size).toBe(0);
  });

  test('should parse code with categories and rows', () => {
    const code = 'Income:\n\tSalary | 5000 | Monthly\nExpenses:\n\tRent | 1500 | Housing';
    const parser = new BudgetCodeParser(code);
    const result = parser.parse();
    const categoryIds = Array.from(result.categories.keys());

    expect(result.categories.size).toBe(2);
    expect(result.rows.size).toBe(2);

    const incomeRows = result.rows.get(categoryIds[0]) as TableRow[];
    expect(incomeRows).toBeInstanceOf(Array);
    expect(incomeRows).toHaveLength(1);

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { id: _incomeId, ...expectedIncomeRow } = incomeRows[0];

    expect(expectedIncomeRow).toEqual({
      checked: false,
      name: 'Salary',
      amount: 5000,
      amountText: '5000',
      comment: 'Monthly',
    });

    const expenseRows = result.rows.get(categoryIds[1]) as TableRow[];
    expect(expenseRows).toBeInstanceOf(Array);
    expect(expenseRows).toHaveLength(1);

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { id: _expenseId, ...expectedExpenseRow } = expenseRows[0];

    expect(expectedExpenseRow).toEqual({
      checked: false,
      name: 'Rent',
      amount: 1500,
      amountText: '1500',
      comment: 'Housing',
    });
  });

  test('should parse checkbox rows correctly', () => {
    const code =
      'Shopping:\n\t[x] | Groceries | 120.50 | Weekly\n\t[ ] | Electronics | 500 | As needed';
    const parser = new BudgetCodeParser(code);
    const result = parser.parse();

    const categoryId = result.categories.keys().next().value!;
    expect(categoryId).toBeTypeOf('string');

    expect(result.categories.size).toBe(1);
    const rows = result.rows.get(categoryId) as TableRow[];
    expect(rows).toBeInstanceOf(Array);
    expect(rows).toHaveLength(2);

    expect(rows[0].checked).toBe(true);
    expect(rows[0].name).toBe('Groceries');
    expect(rows[0].amount).toBe(120.5);

    expect(rows[1].checked).toBe(false);
    expect(rows[1].name).toBe('Electronics');
    expect(rows[1].amount).toBe(500);
  });

  test('should handle amount parsing correctly', () => {
    const code = 'Finances:\n\tSavings | $1,234.56 | Account\n\tDebt | -500.75€ | Credit card';
    const parser = new BudgetCodeParser(code);
    const result = parser.parse();

    const categoryId = result.categories.keys().next().value!;
    expect(categoryId).toBeTypeOf('string');

    const rows = result.rows.get(categoryId) as TableRow[];
    expect(rows).toBeInstanceOf(Array);
    expect(rows).toHaveLength(2);
    expect(rows[0].amount).toBe(1234.56);
    expect(rows[1].amount).toBe(-500.75);
  });

  test.each(['Rent', '[x] | Rent', 'Rent |  | in May'])(
    'should read "%s |" with no amount as a row with amount 0',
    (line) => {
      const { rows, notes } = new BudgetCodeParser(`Home:\n\t${line} |`).parse();

      expect([...rows.values()][0]).toMatchObject([{ name: 'Rent', amount: 0 }]);
      expect(notes.size).toBe(0);
    }
  );

  test.each([
    ['$1,234.56', 1234.56],
    ['500 rub', 500],
    ['TBD', 0],
    // As the table writes a very large and a very small amount.
    ['1e+21', 1e21],
    ['1e-7', 1e-7],
    ['1.2.3e+5', 123],
    ['20e+5', 20],
    ['1e+999', 0],
    ['the trip 2026]]', 2026],
  ])('should read "%s" as an amount and keep its text', (amountText, amount) => {
    const { rows, notes } = new BudgetCodeParser(`Home:\n\tRent | ${amountText} | note`).parse();

    expect([...rows.values()][0]).toMatchObject([
      { name: 'Rent', amount, amountText, comment: 'note' },
    ]);
    expect(notes.size).toBe(0);
  });

  test('should ignore empty lines', () => {
    const code = 'Category 1:\n\tItem 1 | 100\n\n\nCategory 2:\n\n\tItem 2 | 200\n';
    const parser = new BudgetCodeParser(code);
    const result = parser.parse();

    expect(result.categories.size).toBe(2);
    expect(result.rows.size).toBe(2);
  });

  test('should handle rows without catgories', () => {
    const code = 'Salary | 5000 | Monthly\nRent | 1500 | Housing';
    const parser = new BudgetCodeParser(code);
    const result = parser.parse();

    expect(result.categories.size).toBe(1);
    expect(result.categories.get(NO_CATEGORY_ID)).toBe(NO_CATEGORY_NAME);

    const rows = result.rows.get(NO_CATEGORY_ID) as TableRow[];
    expect(rows).toBeInstanceOf(Array);
    expect(rows).toHaveLength(2);
  });

  test('should keep rows above the first category line as the first group', () => {
    const code = '\t[ ] | Rent | 500\nFood:\n\t[ ] | Groceries | 300';
    const result = new BudgetCodeParser(code).parse();

    expect([...result.categories.values()]).toEqual([NO_CATEGORY_NAME, 'Food']);
    expect(result.rows.get(NO_CATEGORY_ID)?.map((row) => row.name)).toEqual(['Rent']);
  });

  test('should skip lines without pipe separator', () => {
    const code =
      'Income:\n\tSalary | 5000 | Monthly\nsome random text\nanother line\n\tRent | 1500';
    const parser = new BudgetCodeParser(code);
    const result = parser.parse();

    const categoryId = result.categories.keys().next().value as string;
    const rows = result.rows.get(categoryId) as TableRow[];
    expect(rows).toHaveLength(2);
    expect(rows[0].name).toBe('Salary');
    expect(rows[1].name).toBe('Rent');
  });

  test('should not create phantom rows from plain text', () => {
    const code = 'Notes about budget\nIncome:\n\tSalary | 5000';
    const parser = new BudgetCodeParser(code);
    const result = parser.parse();

    expect(result.categories.size).toBe(1);
    const categoryId = result.categories.keys().next().value as string;
    const rows = result.rows.get(categoryId) as TableRow[];
    expect(rows).toHaveLength(1);
    expect(rows[0].name).toBe('Salary');
  });

  test('should parse code with Windows-style CRLF line endings', () => {
    const code = 'Income:\r\n\t[ ] | Salary | 5000\r\nExpenses:\r\n\t[ ] | Rent | 1500';
    const parser = new BudgetCodeParser(code);
    const result = parser.parse();
    const categoryIds = Array.from(result.categories.keys());

    expect(result.categories.size).toBe(2);
    expect(result.categories.get(categoryIds[0])).toBe('Income');
    expect(result.categories.get(categoryIds[1])).toBe('Expenses');

    const incomeRows = result.rows.get(categoryIds[0]) as TableRow[];
    expect(incomeRows).toHaveLength(1);
    expect(incomeRows[0].name).toBe('Salary');
    expect(incomeRows[0].amount).toBe(5000);

    const expenseRows = result.rows.get(categoryIds[1]) as TableRow[];
    expect(expenseRows).toHaveLength(1);
    expect(expenseRows[0].name).toBe('Rent');
  });

  test.each([
    ['12,50', 12.5],
    ['200,50 €', 200.5],
    ['1,5', 1.5],
    ['0,125', 0.125],
    ['1,234', 1234],
    ['1,234,567', 1_234_567],
    ['1,234.5', 1234.5],
    ['1.234,56', 1234.56],
    ['1.200', 1.2],
    ['1.125', 1.125],
    ['1.200.000', 1_200_000],
    ['1 234,56', 1234.56],
    ['1\u00A0234,56', 1234.56],
    ["1'234.5", 1234.5],
    ['Rs. 500', 500],
    ['.5', 0.5],
    ['-.5', -0.5],
    ['$.5', 0.5],
    ['-$500', -500],
    ['−500', -500],
    ['500.', 500],
    ['CHF .50', 0.5],
    ['(.5)', 0.5],
    [',5', 0.5],
    ['€,50', 0.5],
    ['Rs.500', 500],
    ['500, 600', 500],
    ["Fr.1'500", 1500],
    ["Fr.1'500.50", 1500.5],
    ['Rs.1 500', 1500],
    ['CHF.1 234,50', 1234.5],
    ['S/.500', 500],
    ['₨.500', 500],
    ['रु.500', 500],
    ['4.99 365', 4.99],
    ['12,50 100', 12.5],
    ['500 until May 2026', 500],
    ['500 2026', 500],
    ['12,50, cash', 12.5],
    ['500 e-transfer', 500],
    ['Wi-Fi 30', 30],
    ['e-bill 50', 50],
    ['-Rs 500', -500],
    ['Wi-Fi -30', -30],
    ['fee\u2212CHF 20', -20],
    ['$-500', -500],
    ['...500', 500],
    ['1\u2019234.50', 1234.5],
    ['1234,567', 1234.567],
    ['1 000 000', 1_000_000],
    ['1.500 000', 1.5],
    ['1,000 000', 1000],
    ['5.5', 5.5],
    ['.5 000', 0.5],
    ['9'.repeat(400), 0],
  ])('should read the amount "%s" as %d', (amountText, amount) => {
    const { rows } = new BudgetCodeParser(`Home:\n\tRent | ${amountText}`).parse();

    expect([...rows.values()][0]).toMatchObject([{ amount, amountText }]);
  });
});
