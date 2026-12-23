export type RowCells = {
  checkbox: string;
  name: string;
  amount: string;
  comment: string;
};

const CHECKBOX_PATTERN = /^\[[xX ]?\]$/;

/** Escapes `|` in the name cell — a raw pipe there reads as a column break. */
export function escapeCell(value: string): string {
  return value.replaceAll('|', String.raw`\|`);
}

/**
 * Splits a budget row into its four logical cells. The comment is the entire
 * remaining tail, rejoined with its pipes intact, so `[[Note|alias]]` survives.
 */
export function splitRowCells(line: string): RowCells {
  const cells = splitColumns(line);
  const first = cells[0].trim();
  const hasCheckbox = CHECKBOX_PATTERN.test(first);
  const offset = hasCheckbox ? 1 : 0;

  return {
    checkbox: hasCheckbox ? first : '',
    name: (cells[offset] ?? '').trim().replaceAll(String.raw`\|`, '|'),
    amount: (cells[offset + 1] ?? '').trim(),
    comment: cells
      .slice(offset + 2)
      .join('|')
      .trim(),
  };
}

/** Splits at each `|` without a backslash before it. iOS has no lookbehind. */
function splitColumns(line: string): string[] {
  const cells: string[] = [];

  for (const part of line.split('|')) {
    if (cells.at(-1)?.endsWith('\\')) {
      cells.push(`${cells.pop()}|${part}`);
    } else {
      cells.push(part);
    }
  }

  return cells;
}
