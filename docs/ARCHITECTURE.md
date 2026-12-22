# Architecture

This file holds what the code cannot tell: how the parts fit together, and the rules that each change keeps. It gives the names of files and types, not links: use a search to find a name. What the plugin does for its user is in [features.md](features.md).

## Bird's-eye view

Budget Planner shows each `budget` code block of a note as an editable table.

- The plugin is a CodeMirror 6 editor extension. It registers no Markdown post processor. Thus the table shows in editing view only, and Reading view shows the plain code block.
- The note is the only storage of a table. The plugin data in Obsidian holds only the settings.

The table and the note stay in sync in three steps:

1. **Read.** `tableExtension` finds each block. `BudgetCodeParser` changes the text of the block into categories and rows. `TableWidget` puts them into two Svelte stores and mounts the `Table` component.
2. **Change.** A component calls an action. The action updates a store.
3. **Write.** In the same call, the action calls `onTableChange`. `TableWidget` formats the store with `formatBudget` and replaces the whole block in the note with one CodeMirror transaction.

`tableExtension` parses a block one time, when it builds the widget of the block. It builds the widgets again only when the text that a change adds or removes holds a code fence marker.

## Codemap

### `src/main.ts`, `src/Plugin.ts`

The entry of the plugin. `BudgetPlannerPlugin` in `Plugin.ts` loads the settings, then registers `tableExtension`, the commands and the settings tab. It is the only file that knows all three modules.

### `src/codeblocks/`

All the code of the table. It has three parts.

**The editor layer** connects the table to CodeMirror.

- `tableExtension.ts` holds a `StateField` of decorations. It finds each block with `BUDGET_BLOCK_REGEX` and replaces the block with a `TableWidget`.
- `TableWidget.ts` is the CodeMirror `WidgetType`. It mounts the Svelte `Table` and writes each change of the table to the note.
- `constants.ts` holds what the two files share: the regex, `widgetChangeAnnotation`, and a registry of the `StateField` (`registerTableField`, `getTableField`). `tableExtension` imports `TableWidget`, so `TableWidget` gets the field from the registry, not from an import.
- `helpers/changesAffectBlockStructure.ts` tells whether a transaction adds or removes a code fence marker.

A widget must stay the same object while its block is in the note. The callbacks of a mounted table point to their widget. The widget finds its block by the position of its DOM. When the DOM is not in the document, as when the user opens a different note, the widget finds the block by its own instance in the decoration set. Two rules keep the instance:

- For a transaction that a widget dispatched, and for a change with no code fence marker, `tableExtension` only maps the positions of the decorations.
- When `tableExtension` builds the decorations again, it uses the old widget for each block whose text did not change. `eq()` compares `src`, the block text of the widget, and the widget updates `src` on each write.

**The data layer** changes the block text into data and back.

- `BudgetCodeParser.ts` reads the text into two maps: the category names by category id, and the rows by category id. The order of the maps is the order in the note.
- `BudgetCodeFormatter.ts` holds `formatBudget`. It writes the two maps as a whole block with aligned columns.
- `helpers/splitRowCells.ts` holds the rule of the `|` separator for the two directions.
- `models/` holds the types that the parts share.

The syntax of a block is in [features.md](features.md). `generateId` makes the id of each row and each category. The ids are not written to the note, so each parse gives new ids. The note holds an amount as a plain number.

**The UI** is in `ui/`. The folder name `componets` is a typo that the project keeps.

- `ui/componets/Table/Table.svelte` is the root component. Each component of the table is in a folder with its name, as `Row/Row.svelte`.
- `actions.ts` holds `createStoreActions`: each change of the table, as add, edit, delete, sort and move.
- `DragAndDrop/DragAndDropManager.ts` connects `sortablejs` to the actions. After a drop it puts the DOM back and calls an action, so that Svelte, not `sortablejs`, moves the row.
- `Editable/renderMarkdown.ts` renders a comment with the Markdown renderer of Obsidian.
- `ui/helpers/moneyFormatter.ts` formats each amount on the screen.

### `src/settings/`

One setting: `defaultBudgetBlock`, the text of a new block. `SettingTab` shows it.

### `src/commands/`

One command, `Insert budget block`. It puts a block with the text from the settings at the cursor.

### `tests/`, `scripts/`

`tests/` holds tests of the editor layer, the data layer and the release script. Other tests are beside their source file as `*.test.ts`. `scripts/` holds the two scripts of the release. They are not part of the plugin.

## Modules

The plugin has three modules, by area: `codeblocks` (the table), `settings` and `commands`. Each one is a folder in `src/`.

- The public API of a module is its `index.ts`.
- `Plugin.ts` connects the modules. `settings` and `commands` get the plugin object as an argument, and import its class only as a type.
- `codeblocks` imports none of them. It gets nothing from the settings.

## Layers

- **Edge to the editor:** `tableExtension`, `TableWidget`.
- **Edge to the user:** the Svelte components, `DragAndDropManager`, `SettingTab`, the command.
- **Check at the edge:** `BudgetCodeParser`. It changes the text of the note into typed rows one time, before the table gets them.
- **Logic:** `createStoreActions` in `actions.ts`.
- **Data:** `TableStore` (categories and rows), `TableStateStore` (selected row, editing flag), `formatBudget`, the note.

In `codeblocks`, the imports go one way. The editor layer imports the UI and the data layer. The UI imports the models and `generateId`. The data layer imports only its helpers and the models.

A component reads a store directly. It changes a store only through an action. `Footer` and `CategoryFooter` calculate the totals themselves, from the store.

## Patterns

- **Context, not props.** Each component in `Table/` that uses a store, the actions or the Markdown context gets it from the Svelte context, by the keys in `Table/constants.ts`. `Table.svelte` sets them. A prop holds only what is different between two instances of a component, as a row or a category id.
- **Mark, update, write.** Each action that changes `TableStore` calls `markDirty`, then updates the store, then calls `onTableChange`. An action that changes only `TableStateStore` writes nothing to the note.

## Invariants

- **I-1.** A table keeps its data only in the note: `src/codeblocks/` uses no plugin data and no browser storage.
  Check: grep `saveData|loadData|localStorage|sessionStorage|indexedDB` in `src/codeblocks/`.
- **I-2.** Only `TableWidget.ts` dispatches a CodeMirror transaction.
  Check: grep `\.dispatch\(` in `src/` except `src/codeblocks/TableWidget.ts`.
- **I-3.** Each transaction that `TableWidget` dispatches has `widgetChangeAnnotation`.
  Without the annotation, `tableExtension` builds the decorations again and replaces the table that the user edits.
- **I-4.** Only `actions.ts` changes a store.
  Check: grep `(store|Store|State)\.(update|set)\(|\$[A-Za-z]*(store|Store|State)[A-Za-z.]* *=[^=]` in `src/` except `src/codeblocks/ui/componets/Table/actions.ts`.
- **I-5.** An action writes to the note before it returns: `actions.ts` has no timer, no debounce and no `await`.
  Check: grep `setTimeout|setInterval|requestAnimationFrame|queueMicrotask|debounce|await` in `src/codeblocks/ui/componets/Table/actions.ts`.
- **I-6.** The parser, the formatter and `splitRowCells` import no package, so they run with no editor and no DOM.
  Check: grep `from '[^.]` in `src/codeblocks/BudgetCodeParser.ts` `src/codeblocks/BudgetCodeFormatter.ts` `src/codeblocks/helpers/splitRowCells.ts`.
- **I-7.** The UI does not import CodeMirror, the editor layer, the parser or the formatter.
  Check: grep `from '[^']*(@codemirror|TableWidget|tableExtension|BudgetCode)` in `src/codeblocks/ui/`.
- **I-8.** `codeblocks` does not import `settings`, `commands` or `Plugin`.
  Check: grep `from '[^']*(Plugin|settings|commands)['/]` in `src/codeblocks/`.
- **I-9.** A file in `src/` imports a different module only through the `index.ts` of that module.
  Check: grep `from '[^']*(settings|commands|codeblocks)/[^']` in `src/`.
- **I-10.** Each amount on the screen goes through `moneyFormatter`.
  Check: grep `Intl\.NumberFormat|toLocaleString|toFixed` in `src/` except `src/codeblocks/ui/helpers/moneyFormatter.ts`.

## Limits of decomposition

- **I-11.** No code file in `src/` or `tests/` has more than 200 lines.
  Check: lines 200 in `src/` `tests/`.
- **I-12.** No folder in `src/` or `tests/` holds more than 6 code files of its own.
  Check: files 6 in `src/` `tests/`.

The numbers come from the sizes of the project: 90% of its code files and of its folders are not larger. A path past a limit is a signal, not a failure. It tells you to count the jobs of the file or the folder. More of the one job of a file goes into the file. A new job goes into a new file.

## Cross-cutting concerns

- **No lost edit.** CodeMirror can destroy a `TableWidget` during an edit, as when the user opens a different note. Each action that changes the data marks the widget as dirty before it changes the store. `destroy()` writes a dirty table to the note before it unmounts the component. When a write fails, the widget stays dirty.
- **Old versions of Obsidian.** The `minAppVersion` is 1.3.5. Each use of a newer API has a fallback. `SettingTab` has `getSettingDefinitions()` for Obsidian 1.13 and later, and `display()` for the older versions. A comment that the Markdown renderer cannot render shows as plain text.
- **Styles.** Each component holds its own styles, with the CSS variables of Obsidian. The build puts the styles into `main.js`. The plugin has no `styles.css`.
- **Dependencies at run time.** `nanoid` and `sortablejs` are in the bundle. `obsidian` and the CodeMirror packages are not: Obsidian gives its own copies.

## Decisions

There is no ADR yet. An ADR goes into `docs/adr/`.
