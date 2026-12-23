import { afterEach, expect, test, vi } from 'vitest';
import { get, writable } from 'svelte/store';

import { setLanguage } from '@/i18n';

import type { TableStateValues, TableStoreValues } from '../../../models';
import { BLOCK_TOP_ID, NO_CATEGORY_ID, NO_CATEGORY_NAME } from '../../../helpers/noCategory';
import { createStoreActions, type StoreActions } from './actions';
import { SortColumn, SortOrder } from './models';

const NOTES: [string, string[]][] = [
  ['food', ['below food']],
  ['r1', ['below r1']],
  ['r2', ['below r2']],
];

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
    onTableChange,
    vi.fn()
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
    vi.fn(),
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

test.each<[string, (actions: StoreActions) => void, [string, string[]][]]>([
  [
    'deleting a row gives its lines to the row above',
    (actions): void => {
      actions.selectRow('r2');
      actions.deleteSelectedRow();
    },
    [
      ['food', ['below food']],
      ['r1', ['below r1', 'below r2']],
    ],
  ],
  [
    'deleting the first row gives its lines to its category',
    (actions): void => {
      actions.selectRow('r1');
      actions.deleteSelectedRow();
    },
    [
      ['food', ['below food', 'below r1']],
      ['r2', ['below r2']],
    ],
  ],
  [
    'adding a category changes no line',
    (actions): void => {
      actions.newCategory();
    },
    NOTES,
  ],
  [
    'sorting leaves each line with its row',
    (actions): void => {
      actions.sortRows(SortOrder.DESC, SortColumn.NAME);
    },
    NOTES,
  ],
  [
    'deleting a different category changes no line',
    (actions): void => {
      actions.deleteCategory('trips');
    },
    NOTES,
  ],
])('lines that are neither a row nor a category: %s', (_name, act, expected) => {
  const row = { checked: false, amount: 1, comment: '' };
  const store = writable<TableStoreValues>({
    categories: new Map([
      ['food', 'Food'],
      ['trips', 'Trips'],
    ]),
    rows: new Map([
      [
        'food',
        [
          { ...row, id: 'r1', name: 'Eggs' },
          { ...row, id: 'r2', name: 'Milk' },
        ],
      ],
    ]),
    notes: new Map(NOTES),
  });

  act(
    createStoreActions(
      store,
      writable<TableStateValues>({ selectedRowId: null, isEditing: false }),
      vi.fn(),
      vi.fn()
    )
  );

  expect([...(get(store).notes ?? [])]).toEqual(expected);
});

test('deleting the no-category group keeps the lines that are below no row, in their order', () => {
  const store = writable<TableStoreValues>({
    categories: new Map([
      ['food', 'Food'],
      [NO_CATEGORY_ID, NO_CATEGORY_NAME],
    ]),
    rows: new Map([
      [NO_CATEGORY_ID, [{ id: 'r1', checked: false, name: 'Milk', amount: 2, comment: '' }]],
    ]),
    notes: new Map([
      [BLOCK_TOP_ID, ['top']],
      [NO_CATEGORY_ID, ['below the group']],
      ['r1', ['below r1']],
    ]),
  });
  const actions = createStoreActions(
    store,
    writable<TableStateValues>({ selectedRowId: 'r1', isEditing: false }),
    vi.fn(),
    vi.fn()
  );

  // The empty group can come first again: then it has no category line of its own.
  actions.deleteSelectedRow();
  actions.moveCategory(NO_CATEGORY_ID, 0);
  actions.deleteCategory(NO_CATEGORY_ID);

  expect(get(store).notes?.get(BLOCK_TOP_ID)).toEqual(['top', 'below the group', 'below r1']);
});
