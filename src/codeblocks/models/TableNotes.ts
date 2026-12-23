import type { CategoryId } from './CategoryId';
import type { RowId } from './RowId';

/**
 * The lines of the block that are neither a row nor a category, by the id of
 * the row or the category line above them. The table does not show them.
 */
export type TableNotes = Map<RowId | CategoryId, string[]>;
