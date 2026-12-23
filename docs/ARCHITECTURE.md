# Architecture

This file holds what the code cannot tell: how the parts fit together, and the rules that each change keeps. It gives the names of files and types, not links: use a search to find a name. What the plugin does for its user is in [features.md](features.md).

## Bird's-eye view

Budget Planner shows each `budget` code block of a note as an editable table.

- The plugin is a CodeMirror 6 editor extension. It registers no Markdown post processor. Thus the table shows in editing view only, and Reading view shows the plain code block.
- The note is the only storage of a table. The plugin data in Obsidian holds only the settings.

The table and the note stay in sync in three steps:

1. **Read.** `tableExtension` finds each block. `BudgetCodeParser` changes the text of the block into categories, rows and notes (the lines that are neither). `TableWidget` puts them into two Svelte stores and mounts the `Table` component.
2. **Change.** A component calls an action. The action updates a store.
3. **Write.** In the same call, the action calls `onTableChange`. `TableWidget` formats the store with `formatBudget` and replaces the whole block in the note with one CodeMirror transaction.

A write of the table only maps the positions of the decorations. So does a change that touches no block and no line with a code fence marker. Any other change makes `tableExtension` build the decorations again, and parse each block again.

## Codemap

### `src/main.ts`, `src/Plugin.ts`

The entry of the plugin. `BudgetPlannerPlugin` in `Plugin.ts` sets the language of the text, loads the settings, then registers `tableExtension`, the commands and the settings tab. It is the only file that knows all the modules.

### `src/codeblocks/`

All the code of the table. It has three parts.

**The editor layer** connects the table to CodeMirror.

- `tableExtension.ts` holds a `StateField` of decorations. It finds each block with `BUDGET_BLOCK_REGEX` and replaces the block with a `TableWidget`.
- `TableWidget.ts` is the CodeMirror `WidgetType`. It mounts the Svelte `Table` and writes each change of the table to the note.
- `constants.ts` holds the regex, `widgetChangeAnnotation`, and a registry of the `StateField` (`registerTableField`, `getTableField`). `tableExtension` imports `TableWidget`, so `TableWidget` gets the field from the registry, not from an import.
- `helpers/changesAffectBlockStructure.ts` tells whether a transaction changes a line that holds a code fence marker.

A widget stays the same object while its block keeps its start and its text. The callbacks of a mounted table point to their widget. The widget finds its block by the position of its DOM. When the DOM is not in the document, as when the user opens a different note, the widget finds the block by its own instance in the decoration set. Two rules keep the instance:

- For a write of the table, and for a change that touches no block and no line with a code fence marker, `tableExtension` only maps the positions of the decorations. A change inside a block or at its edge builds them again, so the table shows an edit from outside it.
- When `tableExtension` builds the decorations again, it keeps the old widget of a block when the old widget starts where the block starts now and holds the same text. The widget updates `src`, its block text, on each write. `TableWidget` has no `eq()`, so CodeMirror never gives the DOM of one widget to another. CodeMirror can draw a widget again before it destroys the old DOM: `toDOM()` unmounts the earlier table first, and `destroy()` acts only on the current DOM.

**The data layer** changes the block text into data and back.

- `BudgetCodeParser.ts` reads the text into three maps: the category names by category id, the rows by category id, and the notes. A note is a line that is neither a row nor a category. Its key is the id of the row or the category above it, or `BLOCK_TOP_ID`, so it moves with that id. The order of the first two maps is the order in the note.
- `BudgetCodeFormatter.ts` holds `formatBudget`. It writes the three maps as a whole block with aligned columns.
- `helpers/splitRowCells.ts` holds the rule of the `|` separator for the two directions.
- `helpers/withAmount.ts` gives a row a new amount. `Row.svelte` uses it.
- `helpers/noCategory.ts` holds the id and the name of the group of the rows above the first category line, and `BLOCK_TOP_ID`, for the two directions.
- `models/` holds the types that the parts share.

The syntax of a block is in [features.md](features.md). `generateId` makes the ids of the rows and the categories. The ids are not written to the note, so each parse gives new ids. The one exception is the fixed id of the group that the parser makes for the rows above the first category line. `formatBudget` writes no category line for a category with the name of that group while no category comes before it. A row keeps the text of its amount in `amountText`. `formatBudget` writes that text, or the plain number when there is none. `withAmount` takes the text off a row when its amount changes.

**The UI** is in `ui/`. The folder name `componets` is a typo that the project keeps.

- `ui/componets/Table/Table.svelte` is the root component. Each component of the table is in a folder with its name, as `Row/Row.svelte`.
- `actions.ts` holds `createStoreActions`: each change of the table, as add, edit, delete, sort and move.
- `DragAndDrop/sortable.svelte.ts` connects `sortablejs` to the actions. `createSortables` gives two Svelte attachments: one for the `<table>` that moves the categories, and one for each category `<tbody>` that moves the rows. Svelte creates and destroys a `Sortable` with its element. After a drop the attachment puts the DOM back and calls an action, so that Svelte, not `sortablejs`, moves the row.
- `Editable/renderMarkdown.ts` renders a comment with the Markdown renderer of Obsidian.
- `ui/helpers/moneyFormatter.ts` formats each amount on the screen.

### `src/settings/`

One setting: `defaultBudgetBlock`, the text of a new block. Its default is the default block in the language of the app. `SettingTab` shows it.

### `src/commands/`

One command, `Insert budget block`. It puts a block with the text from the settings in place of the selection, or at the cursor.

### `src/i18n/`

The text of the plugin in English, Russian, Ukrainian and Spanish. `en.ts` holds every string and gives the keys. `ru.ts`, `uk.ts` and `es.ts` can lack a key. `t(key)` gives the string in the language that `setLanguage` set. It gives English when the language has no dictionary, or when the dictionary lacks the key. `Plugin.onload` calls `setLanguage` with `getLanguage()` before it loads the settings.

### `tests/`, `scripts/`

`tests/` holds tests of the editor layer, the data layer and the release script. Other tests are beside their source file as `*.test.ts`. `scripts/` holds the two scripts of the release. They are not part of the plugin.

## Modules

The plugin has three modules, by area: `codeblocks` (the table), `settings` and `commands`. A fourth module, `i18n`, holds the text that the three show. Each one is a folder in `src/`.

- The public API of a module is its `index.ts`.
- `Plugin.ts` connects the modules. `settings` and `commands` get the plugin object as an argument, and import its class only as a type.
- `codeblocks` imports none of them but `i18n`. It gets nothing from the settings.
- `i18n` imports no module and no package (I-13).

## Layers

- **Edge to the editor:** `tableExtension`, `TableWidget`.
- **Edge to the user:** the Svelte components, `createSortables`, `SettingTab`, the command.
- **Check at the edge:** `BudgetCodeParser`. It changes the text of the note into typed rows one time, before the table gets them.
- **Logic:** `createStoreActions` in `actions.ts`.
- **Data:** `TableStore` (categories, rows and notes), `TableStateStore` (selected row, editing flag), `formatBudget`, the note.

In `codeblocks`, the imports go one way. The editor layer imports the UI and the data layer. The UI imports the models, `generateId`, `helpers/noCategory.ts`, `helpers/withAmount.ts` and `i18n`. The data layer imports only its helpers and the models.

A component reads a store directly. It changes a store only through an action. `Footer` and `CategoryFooter` calculate the totals themselves, from the store.

## Patterns

- **Context for the shared state.** A component in `Table/` gets the stores, the actions and the Markdown context from the Svelte context, by the keys in `Table/constants.ts`. `Table.svelte` sets them. `Editable` and `AddRow` also take callbacks as props: the component that uses them decides what an edit or a click does.
- **Mark, update, write.** Each action that changes `TableStore` calls `markDirty`, then updates the store, then calls `onTableChange`. An action that changes only `TableStateStore` writes nothing to the note.

## Invariants

- **I-1.** A table keeps its data only in the note: `src/codeblocks/` uses no plugin data and no browser storage.
  Check: grep `saveData|loadData|[lL]ocalStorage|sessionStorage|indexedDB` in `src/codeblocks/`.
- **I-2.** Only `TableWidget.ts` calls `dispatch` on an `EditorView`. The insert command changes the note through the Obsidian `Editor`.
  Check: grep `dispatch\(` in `src/` except `src/codeblocks/TableWidget.ts`.
- **I-3.** Each write of the table has `widgetChangeAnnotation`.
  A write of the table replaces the whole block, its fences too. Without the annotation, `tableExtension` would build the decorations again and replace the table that the user edits. The newline that `ensureTrailingNewline` adds below the last block has no annotation: a mapped range would take the newline in. The build keeps the widget, because the text and the start of its block stay the same.
- **I-4.** Only `actions.ts` changes a store.
  Check: grep `(store|Store|State)\.(update|set)\(|\$[A-Za-z]*(store|Store|State)[A-Za-z.]* *[-+*/]?=[^=]|bind:[a-z]+=\{\$` in `src/` except `src/codeblocks/ui/componets/Table/actions.ts`.
- **I-5.** An action writes to the note before it returns: `actions.ts` has no timer, no debounce, no `await` and no `.then`.
  Check: grep `setTimeout|setInterval|requestAnimationFrame|queueMicrotask|debounce|await|\.then\(` in `src/codeblocks/ui/componets/Table/actions.ts`.
- **I-6.** The parser, the formatter and `splitRowCells` import no editor, DOM or UI package, so they run in a plain Node test.
  Check: grep `from '(@codemirror|obsidian|svelte|sortablejs)` in `src/codeblocks/BudgetCodeParser.ts` `src/codeblocks/BudgetCodeFormatter.ts` `src/codeblocks/helpers/splitRowCells.ts`.
- **I-7.** The UI does not import CodeMirror, the editor layer or its constants, the parser or the formatter.
  Check: grep `from '[^']*(@codemirror|TableWidget|tableExtension|BudgetCode)|widgetChangeAnnotation|getTableField|registerTableField|BUDGET_BLOCK_REGEX` in `src/codeblocks/ui/`.
- **I-8.** `codeblocks` does not import `settings`, `commands`, `Plugin` or `main`.
  Check: grep `from '(@/|(\.\./)+)(Plugin|main|settings|commands)['/]` in `src/codeblocks/`.
- **I-9.** A file in `src/` imports a different module only through the `index.ts` of that module.
  Check: grep `from '[^']*(settings|commands|codeblocks|i18n)/[^']` in `src/`.
- **I-10.** Each amount that the table shows goes through `moneyFormatter`. Only the edit field of an amount shows the raw number, and the tooltip of an amount shows its text from the note.
  Check: grep `Intl\.NumberFormat|toLocaleString|toFixed` in `src/` except `src/codeblocks/ui/helpers/moneyFormatter.ts`.
- **I-13.** `src/i18n/` imports no package and no other module. Thus each file that calls `t()` still keeps I-6 and I-7, and `t()` runs in a plain Node test.
  Check: grep `from '([^.]|\.\./)` in `src/i18n/` except `src/i18n/index.test.ts`.

## Limits of decomposition

- **I-11.** A code file in `src/` or `tests/` with more than 200 lines is a signal.
  Check: lines 200 in `src/` `tests/`.
- **I-12.** A folder in `src/` or `tests/` with more than 6 code files of its own is a signal.
  Check: files 6 in `src/` `tests/`.

The numbers come from the sizes of the project in December 2026: 47 of the 53 code files in `src/` and `tests/` have at most 200 lines, and 20 of their 21 folders hold at most 6 code files. A path past a limit is a signal, not a failure. It tells you to count the jobs of the file or the folder. More of the one job of a file goes into the file. A new job goes into a new file.

## Cross-cutting concerns

- **No lost edit.** CodeMirror can destroy a `TableWidget` during an edit, as when the user opens a different note. Each action that changes the data marks the widget as dirty before it changes the store. `destroy()` writes a dirty table to the note before it unmounts the component. When a write fails, the widget stays dirty and keeps its store, and the next draw of the widget writes the store after the CodeMirror update.
- **Old versions of Obsidian.** The `minAppVersion` is 1.3.5. Each use of a newer API has a fallback. `SettingTab` has `getSettingDefinitions()` for Obsidian 1.13 and later, and `display()` for the older versions. A comment that the Markdown renderer cannot render shows as plain text. `getLanguage()` is new in 1.8.7: an older app shows the text in English.
- **The text.** Each string that the user sees, and each name that the plugin writes into the note, goes through `t()` of `i18n`. The name of the group of the rows above the first category line is the one exception: the store and the note keep `NO_CATEGORY_NAME`, because the parser and the formatter compare a category name with it, and `CategoryRow` shows `t('noCategory')` in its place. Call `t()` when the code runs, not when its module loads: `onload` sets the language after the modules load, so a string that a module computes at load stays English. In the note, the language changes only the text of a new block, a new row and a new category. An existing block keeps its text. The amounts keep the `en-US` format (I-10).
- **Styles.** Each component holds its own styles, with the CSS variables of Obsidian. The build puts the styles into `main.js`. The plugin has no `styles.css`.
- **Dependencies at run time.** `nanoid`, `sortablejs` and the Svelte runtime are in the bundle. `obsidian` and the CodeMirror packages are not: Obsidian gives its own copies.

## Decisions

An ADR goes into `docs/adr/`.

- [0001 Translation of the plugin's text](adr/0001-plugin-text-translation.md)
- [0002 Reading of an amount](adr/0002-reading-amounts.md)
