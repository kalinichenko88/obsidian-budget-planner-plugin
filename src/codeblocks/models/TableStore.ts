import type { Writable } from 'svelte/store';

import type { TableCategories } from './TableCategories';
import type { TableNotes } from './TableNotes';
import type { TableRows } from './TableRows';

export type TableStoreValues = {
  categories: TableCategories;
  rows: TableRows;
  notes?: TableNotes;
};

export type TableStore = Writable<TableStoreValues>;
