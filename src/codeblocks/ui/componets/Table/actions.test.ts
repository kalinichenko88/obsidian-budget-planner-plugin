import { expect, test, vi } from 'vitest';
import { get, writable } from 'svelte/store';

import type { TableStateValues, TableStoreValues } from '../../../models';
import { createStoreActions } from './actions';

test('moveCategory moves a category above one that has no rows', () => {
  const rows = new Map([
    ['groceries', [{ id: 'r1', checked: false, name: 'Milk', amount: 2, comment: '' }]],
  ]);
  const store = writable<TableStoreValues>({
    categories: new Map([
      ['food', 'Food'],
      ['groceries', 'Groceries'],
    ]),
    rows,
  });
  const onTableChange = vi.fn();
  const { moveCategory } = createStoreActions(
    store,
    writable<TableStateValues>({ selectedRowId: null, isEditing: false }),
    onTableChange
  );

  moveCategory('groceries', 0);

  expect([...get(store).categories.keys()]).toEqual(['groceries', 'food']);
  expect(get(store).rows).toEqual(rows);
  expect(onTableChange).toHaveBeenCalledOnce();
});
