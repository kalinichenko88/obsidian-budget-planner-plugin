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

<tr class="meta">
  <td></td>
  <td></td>

  <td class="cell">
    <div class="wrapper">
      <span class="label">{t('count')}</span>
      <div>{rowsCount}</div>
      {#if isUncheckedShown}
        <span class="label">{t('unchecked')}</span>
        <div>{uncheckedRowsCount}</div>
      {/if}
    </div>
  </td>

  <td class="cell">
    <div class="wrapper">
      <span class="label">{t('sum')}</span>
      <div>{moneyFormatter.format(rowsSum)}</div>
      {#if isUncheckedSumShown}
        <span class="label">{t('unchecked')}</span>
        <div>{moneyFormatter.format(uncheckedRowsSum)}</div>
      {/if}
    </div>
  </td>

  <td></td>
</tr>

<style>
  .cell {
    font-size: var(--font-smallest);

    > .wrapper {
      display: grid;
      grid-template-columns: auto max-content;
      text-align: end;
      align-items: center;
      justify-items: end;
      gap: 0 0.5rem;
      padding: var(--size-2-2) var(--size-4-2);

      @media (max-width: 480px) {
        grid-template-columns: 1fr;
        gap: 0;
      }
    }

    .label {
      font-size: calc(var(--font-smallest) - 5%);
      white-space: nowrap;
    }
  }
</style>
