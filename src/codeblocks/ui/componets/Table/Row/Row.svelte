<script lang="ts">
  import { getContext } from 'svelte';
  import { Menu } from 'obsidian';

  import { t } from '@/i18n';

  import type { TableRow, TableStateStore } from '../../../../models';
  import type { StoreActions } from '../actions';
  import { STORE_ACTIONS_CONTEXT_KEY, STORE_STATE_CONTEXT_KEY } from '../constants';

  import Editable from '../Editable/Editable.svelte';
  import Icon from '../AddRow/Icon/Icon.svelte';

  type Props = {
    row: TableRow;
  };

  const { row }: Props = $props();

  const tableState = getContext<TableStateStore>(STORE_STATE_CONTEXT_KEY);
  const { selectRow, newCategory, newRow, deleteSelectedRow, updateRow, toggleEditing } =
    getContext<StoreActions>(STORE_ACTIONS_CONTEXT_KEY);

  const setCell = <K extends 'name' | 'comment'>(key: K, value: TableRow[K]): void => {
    if (row[key] !== value) {
      updateRow({ ...row, [key]: value });
    }
  };

  // The amount and its text when the edit starts: Escape gives back that amount,
  // and its text with it. Any other amount drops the text for good.
  let startAmount: Pick<TableRow, 'amount' | 'amountText'> | null = null;

  const handleOnAmountEditing = (isEditing: boolean): void => {
    if (isEditing) {
      startAmount = { amount: row.amount, amountText: row.amountText };
    }
    toggleEditing(isEditing);
  };

  const setAmount = (amount: number): void => {
    if (row.amount !== amount) {
      const amountText = amount === startAmount?.amount ? startAmount.amountText : undefined;
      updateRow({ ...row, amount, amountText });
    }
  };

  export const handleOnMenu = (event: MouseEvent): void => {
    event.preventDefault();
    selectRow(row.id);
    new Menu()
      .addItem((item) => {
        item.setTitle(t('newRow'));
        item.setIcon('between-horizontal-end');
        item.onClick(() => newRow());
      })
      .addItem((item) => {
        item.setTitle(t('newCategory'));
        item.setIcon('table-rows-split');
        item.onClick(() => newCategory());
      })
      .addSeparator()
      .addItem((item) => {
        item.setTitle(t('deleteSelectedRow'));
        item.setIcon('list-x');
        item.onClick(deleteSelectedRow);
      })
      .showAtMouseEvent(event);
  };

  export const handleOnRowClick = (): void => {
    selectRow(null);
  };

  export const handleOnCheckboxClick = (): void => {
    selectRow(null);
    updateRow({ ...row, checked: !row.checked });
  };
</script>

<tr
  class={['row', { selected: $tableState.selectedRowId === row.id, checked: row.checked }]}
  data-row-id={row.id}
  onclick={handleOnRowClick}
  oncontextmenu={handleOnMenu}
>
  <td class="drag-handle row-drag-handle">
    <Icon name="grip-vertical" />
  </td>

  <td class="check-wrapper">
    <div
      class="check"
      role="button"
      tabindex="0"
      aria-label={t('toggleRowCheckbox')}
      onclick={handleOnCheckboxClick}
      onkeydown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleOnCheckboxClick();
        }
      }}
    >
      <input type="checkbox" name="checkbox" id={`checkbox-${row.id}`} checked={row.checked} />
    </div>
  </td>

  <td class="cell" title={row.name}>
    <Editable
      value={row.name}
      onChange={(value) => setCell('name', String(value))}
      onEditingChange={toggleEditing}
      truncate={true}
    />
  </td>

  <td class="cell">
    <Editable
      value={row.amount}
      onChange={(value) => setAmount(Number(value))}
      onEditingChange={handleOnAmountEditing}
    />
  </td>

  <td class="cell" title={row.comment}>
    <Editable
      value={row.comment}
      onChange={(value) => setCell('comment', String(value))}
      onEditingChange={toggleEditing}
      truncate={true}
      markdown={true}
    />
  </td>
</tr>

<style>
  tr.row.selected,
  tr.row.selected:hover {
    background: var(--table-selection);
  }

  tr.row.checked,
  tr.row.checked:hover {
    background: var(--color-base-20);
    color: var(--color-base-60);
  }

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

  .check-wrapper {
    padding: 0;
  }

  .check {
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: var(--size-2-2);

    & > input {
      margin: 0;
      pointer-events: none;
    }
  }

  .cell {
    position: relative;
    padding: var(--size-2-2) var(--size-4-2);
  }
</style>
