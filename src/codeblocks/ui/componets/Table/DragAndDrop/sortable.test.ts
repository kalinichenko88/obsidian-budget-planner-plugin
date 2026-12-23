import { describe, expect, test, vi, type Mock } from 'vitest';
import type { Options, SortableEvent } from 'sortablejs';

import type { StoreActions } from '../actions';
import { createSortables } from './sortable.svelte';

const created: Options[] = [];

vi.mock('sortablejs', () => {
  return {
    default: {
      create: (_el: unknown, options: Options): unknown => {
        created.push(options);

        return { option: vi.fn(), destroy: vi.fn() };
      },
    },
  };
});

const setup = (): Sortables & { actions: Record<'moveRow' | 'moveCategory', Mock> } => {
  created.length = 0;
  const actions = { moveRow: vi.fn(), moveCategory: vi.fn() };
  const sortables = createSortables(actions as unknown as StoreActions, () => {
    return false;
  });

  return { actions, ...sortables };
};

// Stand-ins for the DOM nodes: the module reads only these fields.
const node = (dataset: Record<string, string>): HTMLElement => {
  return { dataset, nextSibling: null, insertBefore: vi.fn() } as unknown as HTMLElement;
};

const drop = (options: Options, event: Partial<SortableEvent>): void => {
  options.onStart?.(event as SortableEvent);
  options.onEnd?.(event as SortableEvent);
};

describe('createSortables', () => {
  test('a row dropped in another category goes back in the DOM before moveRow', () => {
    const { actions, rowSortable } = setup();
    rowSortable(node({}) as HTMLTableSectionElement);
    const [item, from, to] = [
      node({ rowId: 'r1' }),
      node({ categoryId: 'c1' }),
      node({ categoryId: 'c2' }),
    ];

    drop(created[0], { item, from, to, oldDraggableIndex: 0, newDraggableIndex: 1 });

    expect(from.insertBefore).toHaveBeenCalledWith(item, null);
    expect(actions.moveRow).toHaveBeenCalledWith('r1', 'c1', 'c2', 1);
    expect(vi.mocked(from.insertBefore).mock.invocationCallOrder[0]).toBeLessThan(
      actions.moveRow.mock.invocationCallOrder[0]
    );
  });

  test('a row or a category dropped at its own place calls no action', () => {
    const { actions, rowSortable, categorySortable } = setup();
    rowSortable(node({}) as HTMLTableSectionElement);
    categorySortable(node({}) as HTMLTableElement);
    const category = node({ categoryId: 'c1' });

    drop(created[0], {
      item: node({ rowId: 'r1' }),
      from: category,
      to: category,
      oldDraggableIndex: 2,
      newDraggableIndex: 2,
    });
    drop(created[1], { item: category, oldDraggableIndex: 1, newDraggableIndex: 1 });

    expect(actions.moveRow).not.toHaveBeenCalled();
    expect(actions.moveCategory).not.toHaveBeenCalled();
  });

  test('the rows of one table share a group that another table does not have', () => {
    const first = setup();
    first.rowSortable(node({}) as HTMLTableSectionElement);
    first.rowSortable(node({}) as HTMLTableSectionElement);
    const [a, b] = created.map((options) => {
      return options.group;
    });
    const second = setup();
    second.rowSortable(node({}) as HTMLTableSectionElement);

    expect(a).toBeTruthy();
    expect(b).toBe(a);
    expect(created[0].group).not.toBe(a);
  });
});

type Sortables = ReturnType<typeof createSortables>;
