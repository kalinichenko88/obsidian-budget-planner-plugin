<script lang="ts">
  import { getContext } from 'svelte';

  import { t } from '@/i18n';

  import type { CategoryId, TableStore } from '../../../../models';
  import { moneyFormatter } from '../../../helpers/moneyFormatter';
  import { STORE_CONTEXT_KEY } from '../constants';

  type Props = {
    categoryId: CategoryId;
  };

  const { categoryId }: Props = $props();

  const store = getContext<TableStore>(STORE_CONTEXT_KEY);
  const rows = $derived($store.rows.get(categoryId) || []);
  const uncheckedRows = $derived(rows.filter((row) => !row.checked));

  const rowsCount = $derived(rows.length);
  const rowsSum = $derived(rows.reduce((acc, row) => acc + row.amount, 0));

  const uncheckedRowsCount = $derived(uncheckedRows.length);
  const uncheckedRowsSum = $derived(uncheckedRows.reduce((acc, row) => acc + row.amount, 0));

  const isUncheckedShown = $derived(uncheckedRowsCount > 0 && uncheckedRowsCount !== rowsCount);
  const isUncheckedSumShown = $derived(uncheckedRowsSum > 0 && uncheckedRowsSum !== rowsSum);
</script>

{#snippet pair(label: 'count' | 'sum' | 'unchecked', value: string | number)}
  <div class="pair">
    <span class="label">{t(label)}</span>
    <span>{value}</span>
  </div>
{/snippet}

<tr class="meta">
  <td></td>
  <td></td>

  <td class="cell">
    <div class="wrapper">
      {@render pair('count', rowsCount)}
      {#if isUncheckedShown}
        {@render pair('unchecked', uncheckedRowsCount)}
      {/if}
    </div>
  </td>

  <td class="cell">
    <div class="wrapper">
      {@render pair('sum', moneyFormatter.format(rowsSum))}
      {#if isUncheckedSumShown}
        {@render pair('unchecked', moneyFormatter.format(uncheckedRowsSum))}
      {/if}
    </div>
  </td>

  <td></td>
</tr>

<style>
  .cell {
    font-size: var(--font-smallest);

    > .wrapper {
      padding: var(--size-2-2) var(--size-4-2);
      text-align: end;
    }

    /* A sum that does not fit beside its label goes under it, inside the column. */
    .pair {
      display: flex;
      flex-wrap: wrap;
      justify-content: end;
      align-items: center;
      column-gap: 0.5rem;
    }

    .label {
      font-size: calc(var(--font-smallest) - 5%);
    }
  }
</style>
