<script lang="ts">
  import { get } from 'svelte/store';
  import { setContext, untrack } from 'svelte';

  import { t } from '@/i18n';

  import type {
    MarkdownContext,
    TableCategories,
    TableRows,
    TableStateStore,
    TableStore,
  } from '../../../models';
  import { createStoreActions } from './actions';
  import {
    STORE_CONTEXT_KEY,
    STORE_STATE_CONTEXT_KEY,
    STORE_ACTIONS_CONTEXT_KEY,
    MARKDOWN_CONTEXT_KEY,
  } from './constants';

  import Head from './Head/Head.svelte';
  import CategoryRow from './CategoryRow/CategoryRow.svelte';
  import Row from './Row/Row.svelte';
  import CategoryFooter from './CategoryFooter/CategoryFooter.svelte';
  import Footer from './Footer/Footer.svelte';
  import AddRow from './AddRow/AddRow.svelte';
  import { createSortables } from './DragAndDrop/sortable.svelte';

  type Props = {
    tableStore: TableStore;
    tableStateStore: TableStateStore;
    onTableChange: (categories: TableCategories, rows: TableRows) => void;
    markDirty?: () => void;
    markdown?: MarkdownContext | null;
  };

  const {
    tableStore,
    tableStateStore,
    onTableChange,
    markDirty,
    markdown = null,
  }: Props = $props();

  untrack(() => {
    setContext(STORE_CONTEXT_KEY, tableStore);
    setContext(STORE_STATE_CONTEXT_KEY, tableStateStore);
    setContext(MARKDOWN_CONTEXT_KEY, markdown);
  });

  const syncToDocument = (): void => {
    const state = get(tableStore);
    onTableChange(state.categories, state.rows);
  };

  const storeActions = untrack(() =>
    createStoreActions(tableStore, tableStateStore, syncToDocument, markDirty)
  );
  setContext(STORE_ACTIONS_CONTEXT_KEY, storeActions);

  const { newCategory, newRow } = storeActions;
  const { categorySortable, rowSortable } = createSortables(storeActions, () => {
    return $tableStateStore.isEditing;
  });
</script>

<div class="table-container">
  <table class="table" {@attach categorySortable}>
    <Head />

    {#each $tableStore.categories.entries() as [categoryId, categoryName] (categoryId)}
      <tbody class="category-group" data-category-id={categoryId} {@attach rowSortable}>
        <CategoryRow
          {categoryId}
          {categoryName}
          isDeletingEnabled={$tableStore.categories.size > 1}
        />

        {#each $tableStore.rows.get(categoryId) || [] as row (row.id)}
          <Row {row} />
        {/each}

        <AddRow text={t('newRow')} onClick={() => newRow(categoryId)} />

        {#if $tableStore.categories.size > 1}
          <CategoryFooter {categoryId} />
        {/if}
      </tbody>
    {/each}

    <tbody class="static-row">
      <AddRow text={t('newCategory')} onClick={newCategory} />
    </tbody>

    <Footer />
  </table>
</div>

<style>
  .table-container {
    position: relative;
    width: 100%;
  }

  .table {
    width: 100%;
    margin: 0;
    border-collapse: collapse;
    border-spacing: 0;
    table-layout: fixed;
  }

  /* No `border="1"` on the table: it draws the cells with `inset`, which Chromium shades. */
  .table,
  .table :global(th),
  .table :global(td) {
    border: var(--table-border-width) solid var(--table-border-color);
  }

  :global(.sortable-ghost-row) {
    opacity: 0.4;
    background: var(--interactive-accent) !important;
  }

  :global(.sortable-ghost-category) {
    opacity: 0.4;
    background: var(--interactive-accent) !important;
  }

  :global(.sortable-chosen-row) {
    background: var(--table-selection) !important;
  }

  :global(.sortable-chosen-category) {
    background: var(--table-selection) !important;
  }
</style>
