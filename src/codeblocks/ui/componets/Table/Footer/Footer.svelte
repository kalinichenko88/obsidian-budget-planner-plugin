<script lang="ts">
  import { getContext } from 'svelte';

  import { t } from '@/i18n';

  import type { TableRow, TableStore } from '../../../../models';
  import { moneyFormatter } from '../../../helpers/moneyFormatter';
  import { STORE_CONTEXT_KEY } from '../constants';

  const store = getContext<TableStore>(STORE_CONTEXT_KEY);

  const allRows = $derived(
    Array.from($store.rows.values()).reduce<TableRow[]>((acc, rows) => acc.concat(rows), [])
  );
  const uncheckedRows = $derived(allRows.filter((row) => !row.checked));

  const rowsCount = $derived(allRows.length);
  const rowsSum = $derived(allRows.reduce((acc, row) => acc + row.amount, 0));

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

<tfoot>
  <tr class="summary">
    <th colspan="3">
      <div class="wrapper">
        {@render pair('count', rowsCount)}
        {#if isUncheckedShown}
          {@render pair('unchecked', uncheckedRowsCount)}
        {/if}
      </div>
    </th>
    <th>
      <div class="wrapper">
        {@render pair('sum', moneyFormatter.format(rowsSum))}
        {#if isUncheckedSumShown}
          {@render pair('unchecked', moneyFormatter.format(uncheckedRowsSum))}
        {/if}
      </div>
    </th>
    <th></th>
  </tr>
</tfoot>

<style>
  .summary > th {
    font-size: var(--font-smallest);
  }

  .wrapper {
    text-align: end;
    padding: var(--size-2-2) var(--size-4-2);
  }

  /* A sum that does not fit beside its label goes under it, inside the column. */
  .pair {
    display: flex;
    flex-wrap: wrap;
    justify-content: end;
    align-items: baseline;
    column-gap: 0.5rem;
  }

  .label {
    font-size: calc(var(--font-smallest) - 5%);
    font-weight: var(--font-normal);
  }
</style>
