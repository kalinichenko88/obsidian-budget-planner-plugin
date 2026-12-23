import { afterEach, expect, test, vi } from 'vitest';
import { get, writable } from 'svelte/store';

import { setLanguage } from '@/i18n';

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

afterEach(() => {
  setLanguage('en');
});

test.each([
  ['en', 'New Category 2', 'New Row'],
  ['uk', 'Нова категорія 2', 'Новий рядок'],
])('newCategory writes the names of the %s dictionary into the note', (language, category, row) => {
  setLanguage(language);
  const store = writable<TableStoreValues>({
    categories: new Map([['food', 'Food']]),
    rows: new Map([['food', []]]),
  });
  const { newCategory } = createStoreActions(
    store,
    writable<TableStateValues>({ selectedRowId: null, isEditing: false }),
    vi.fn()
  );

  newCategory();

  const [, categoryId] = [...get(store).categories.keys()];
  expect(get(store).categories.get(categoryId)).toBe(category);
  expect(
    get(store)
      .rows.get(categoryId)
      ?.map((r) => r.name)
  ).toEqual([row]);
});
