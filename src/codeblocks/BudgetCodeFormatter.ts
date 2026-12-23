import type { CategoryId, RowId, TableRow, TableStoreValues } from './models';
import { parseAmount } from './helpers/parseAmount';
import { escapeCell, type RowCells } from './helpers/splitRowCells';
import { BLOCK_TOP_ID, NO_CATEGORY_NAME } from './helpers/noCategory';

type Line = string | RowCells;

export function formatBudget(values: TableStoreValues): string {
  const topNotes = values.notes?.get(BLOCK_TOP_ID) ?? [];
  const lines: Line[] = [...topNotes];
  const pushNotes = (id: RowId | CategoryId): void => {
    values.notes?.get(id)?.forEach((note) => lines.push(note));
  };

  values.categories.forEach((categoryName, categoryId) => {
    // Rows with no category above them parse back into the no-category group,
    // so that group needs no line of its own.
    const isLeadingNoCategory =
      lines.length === topNotes.length && categoryName === NO_CATEGORY_NAME;

    if (!isLeadingNoCategory) {
      // A code fence at the start of the line would close the block.
      lines.push(`${categoryName.replace(/^(\s*`{3,})+/, '').replace(/:+$/, '')}:`.trim());
    }
    pushNotes(categoryId);

    for (const row of values.rows.get(categoryId) || []) {
      const line = {
        checkbox: row.checked ? '[x]' : '[ ]',
        // Name is counted from the left, so a raw `|` in it would be read
        // back as a column break and swallow the amount.
        name: escapeCell(row.name || ''),
        amount: formatAmount(row),
        comment: row.comment || '',
      };

      // A row with neither a name nor an amount carries nothing.
      if (line.name || line.amount) {
        lines.push(line);
      }
      pushNotes(row.id);
    }
  });

  // Only rows carrying both values take part in column alignment.
  const wide = lines.filter((l): l is RowCells => typeof l !== 'string' && !!l.name && !!l.amount);
  const nameWidth = Math.max(0, ...wide.map((r) => r.name.length));
  const amountWidth = Math.max(0, ...wide.map((r) => r.amount.length));

  const content = lines
    .map((line) => {
      if (typeof line === 'string') return line;

      const row = `\t${line.checkbox} | ${line.name.padEnd(nameWidth)} | ${line.amount.padEnd(amountWidth)}`;
      return (line.comment ? `${row} | ${line.comment}` : row).replace(/\s+$/, '');
    })
    .join('\n');

  return `\`\`\`budget\n${content}${content ? '\n' : ''}\`\`\``;
}

// The text of the note stays until the user gives the row a different amount.
function formatAmount({ amount, amountText }: TableRow): string {
  if (amountText && parseAmount(amountText) === amount) {
    return amountText;
  }

  return amount?.toString() || '';
}
