import Sortable, { type Options, type SortableEvent } from 'sortablejs';
import type { Attachment } from 'svelte/attachments';

import type { CategoryId, RowId } from '../../../../models';
import type { StoreActions } from '../actions';
import { generateId } from '../../../../helpers/generateId';

/**
 * The drag and drop of one table: `categorySortable` for the `<table>`, `rowSortable` for each
 * `tbody.category-group`. Sortable matches `draggable` when a drag starts, so a row that Svelte
 * adds to a `tbody` needs no new Sortable.
 */
export const createSortables = (actions: StoreActions, isDisabled: () => boolean): Sortables => {
  // One group per table, so that two blocks in one note do not exchange rows.
  const group = `rows-${generateId()}`;
  let originParent: HTMLElement | null = null;
  let originNextSibling: Node | null = null;

  const saveDragOrigin = (event: SortableEvent): void => {
    originParent = event.from;
    originNextSibling = event.item.nextSibling;
  };

  // The keyed `each` of Svelte must move the node, not Sortable. Without this, a drag between
  // categories shows a duplicate or a lost row.
  const revertDom = (item: HTMLElement): void => {
    originParent?.insertBefore(item, originNextSibling);
    originParent = null;
    originNextSibling = null;
  };

  const attach = (el: HTMLElement, options: Options): (() => void) => {
    const sortable = Sortable.create(el, { animation: 150, onStart: saveDragOrigin, ...options });

    // A nested effect: a read in the attachment itself runs it again, and creates the Sortable
    // again, on each toggle of the edit mode.
    $effect(() => {
      sortable.option('disabled', isDisabled());
    });

    return () => {
      sortable.destroy();
    };
  };

  const categorySortable: Attachment<HTMLTableElement> = (table) => {
    return attach(table, {
      handle: '.category-drag-handle',
      draggable: 'tbody.category-group',
      ghostClass: 'sortable-ghost-category',
      chosenClass: 'sortable-chosen-category',
      onEnd: ({ item, oldDraggableIndex, newDraggableIndex }) => {
        if (
          oldDraggableIndex === undefined ||
          newDraggableIndex === undefined ||
          oldDraggableIndex === newDraggableIndex
        ) {
          return;
        }

        const categoryId = item.dataset.categoryId as CategoryId;
        if (!categoryId) {
          return;
        }

        revertDom(item);
        actions.moveCategory(categoryId, newDraggableIndex);
      },
    });
  };

  const rowSortable: Attachment<HTMLTableSectionElement> = (tbody) => {
    return attach(tbody, {
      handle: '.row-drag-handle',
      draggable: 'tr.row',
      group,
      ghostClass: 'sortable-ghost-row',
      chosenClass: 'sortable-chosen-row',
      onEnd: ({ item, from, to, oldDraggableIndex, newDraggableIndex }) => {
        if (oldDraggableIndex === undefined || newDraggableIndex === undefined) {
          return;
        }

        const rowId = item.dataset.rowId as RowId;
        const fromCategoryId = from.dataset.categoryId as CategoryId;
        const toCategoryId = to.dataset.categoryId as CategoryId;
        const isSamePlace =
          fromCategoryId === toCategoryId && oldDraggableIndex === newDraggableIndex;

        if (!rowId || !fromCategoryId || !toCategoryId || isSamePlace) {
          return;
        }

        revertDom(item);
        actions.moveRow(rowId, fromCategoryId, toCategoryId, newDraggableIndex);
      },
    });
  };

  return { categorySortable, rowSortable };
};

type Sortables = {
  categorySortable: Attachment<HTMLTableElement>;
  rowSortable: Attachment<HTMLTableSectionElement>;
};
