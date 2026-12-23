<script lang="ts">
  import { Menu } from 'obsidian';
  import { getContext } from 'svelte';

  import { t } from '@/i18n';

  import type { CategoryId } from '../../../../models';
  import { NO_CATEGORY_NAME } from '../../../../helpers/noCategory';
  import type { StoreActions } from '../actions';
  import { STORE_ACTIONS_CONTEXT_KEY } from '../constants';

  import Editable from '../Editable/Editable.svelte';
  import Icon from '../AddRow/Icon/Icon.svelte';

  type Props = {
    categoryId: CategoryId;
    categoryName: string;
    isDeletingEnabled: boolean;
  };

  const { categoryId, categoryName, isDeletingEnabled }: Props = $props();

  const { newCategory, deleteCategory, selectRow, updateCategory, toggleEditing } =
    getContext<StoreActions>(STORE_ACTIONS_CONTEXT_KEY);

  // The store and the note keep the marker; the cell shows a label in its place.
  const isNoCategory = $derived(categoryName === NO_CATEGORY_NAME);
  let editsNoCategory = false;

  const handleOnEditingChange = (isEditing: boolean): void => {
    if (isEditing) {
      editsNoCategory = isNoCategory;
    }
    toggleEditing(isEditing);
  };

  export const handleOnMenu = (event: MouseEvent): void => {
    event.preventDefault();
    selectRow(null);
    new Menu()
      .addItem((item) => {
        item
          .setTitle(t('newCategory'))
          .setIcon('table-rows-split')
          .onClick(() => newCategory());
      })
      .addSeparator()
      .addItem((item) => {
        item
          .setTitle(t('deleteCategory'))
          .setIcon('list-x')
          .setDisabled(!isDeletingEnabled)
          .onClick(() => deleteCategory(categoryId));
      })
      .showAtMouseEvent(event);
  };

  export const handleOnChange = (value: string | number): void => {
    // Escape gives back the label: it stands for the marker, so no category line is written.
    const name =
      editsNoCategory && String(value) === t('noCategory') ? NO_CATEGORY_NAME : String(value);

    if (name !== categoryName) {
      updateCategory(categoryId, name);
    }
  };
</script>

<tr class="category" oncontextmenu={handleOnMenu}>
  <td class="drag-handle category-drag-handle">
    <Icon name="grip-vertical" />
  </td>
  <td colspan={4} class="cell">
    <Editable
      value={isNoCategory ? t('noCategory') : categoryName}
      onChange={handleOnChange}
      onEditingChange={handleOnEditingChange}
    />
  </td>
</tr>

<style>
  .drag-handle {
    cursor: grab;
    color: var(--text-faint);
    padding: 0;
    text-align: center;
    vertical-align: middle;
    width: 24px;
  }

  .drag-handle:hover {
    color: var(--text-muted);
  }

  .category {
    font-size: 0.9em;
    font-weight: bold;

    & > .cell {
      position: relative;
      height: 38.9px;
      padding: var(--size-2-2) var(--size-4-2);
    }
  }
</style>
