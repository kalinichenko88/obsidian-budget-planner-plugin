---
name: manual-test
description: >-
  Use when a change to the Budget Planner plugin needs a check in the real Obsidian app: a cell
  edit, a checkbox, a category rename, a context menu, drag and drop, the write of a table to its
  note, switching between notes. Use before a pull request that changes src/codeblocks/ or its
  Svelte components, and when the user asks to test the plugin by hand, to run it in Obsidian, or
  for a manual test. No unit test mounts a component (Vitest has no DOM): the unit tests check the
  parser, the formatter and the writes of the widget, but no click or key in the table.
---

# Manual test in Obsidian

`drive.js` opens a new test vault in the running Obsidian app, with the plugin built from this
checkout. It clicks, types and presses keys through the Chrome DevTools Protocol, so the table gets
the same trusted events as from a person. **The note on disk is the result.** Each case starts with
`mark` and ends with `diff`, which shows what the case changed in each note.

## Before the run

- macOS, and Obsidian from an installer of 1.12.7 or later: the installer brings the `obsidian`
  command.
- `npm install` has run in this checkout: `open` builds the plugin.
- In Obsidian: **Settings → General → Command line interface** is on, and its `obsidian` command
  is registered on PATH. When `open` says that the CLI does not answer, the first line of its
  message is the last error of the CLI. When the setting is on but `~/.obsidian-cli.sock` is
  gone, ask the user to quit Obsidian and open it again.
- At least one vault window of the user is open in Obsidian: the test vault opens from it, and
  `close` takes the test vault off the vault list through it.
- The language of the Obsidian app. The steps and the **Expect** lines give the English text of
  the plugin. In Spanish, Russian or Ukrainian, the plugin takes its menu items, "No category",
  the name of a new category and of its first row, and the default block from `src/i18n/es.ts`,
  `ru.ts` or `uk.ts`: compare with those strings. Other languages get the English text.
- The test vault opens in its own window, and `open` and `shot` bring Obsidian to the front. Tell
  the user not to type in Obsidian during the run. One run at a time on a Mac: two runs share the
  keyboard focus, and the `open` or `shot` of one run takes the focus from a cell of the other.

The notes of the user stay as they are. Each call to the test vault names it with `vault=`: with the
test vault closed, the call fails with "Vault not found.". Only `open` and `close` make calls with
no `vault=`, through the vault window that had focus last: `version` and `vaults verbose` only read,
and `vault-open` and `vault-remove` name the test vault. `open` builds the plugin into `dist/`: a
vault of the user that links `dist/`, as CONTRIBUTING sets up, gets that build too. `type`, `paste`,
a letter with no modifier and `key Mod+a` go only to the text field of a table cell: with the focus
anywhere else they stop with an error that names the focused element. A click that missed its cell
must not let `Mod+a` and the text replace the whole note.

## Commands

Set `D=.claude/skills/manual-test/drive.js` in each shell call (a shell variable does not carry
to the next call), then `node $D <command>`:

| Command                              | What it does                                                                                                                                                                                                                                                      |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `open`                               | Builds the plugin, writes a new vault from `vault/`, opens it with the plugin on. Run it again for a clean state.                                                                                                                                                 |
| `note <file>`                        | Opens a note of the test vault, as `note Trip.md`.                                                                                                                                                                                                                |
| `click <selector> [n]`               | Left click on the center of match `n` (from 0). It looks in the active note first, then in the window (menus). It waits until the element stays still. It stops with an error when the element still moves after 1.5 s, or when another element covers the point. |
| `rclick <selector> [n]`              | Right click: opens the context menu.                                                                                                                                                                                                                              |
| `drag <selector> <n> <selector> <m>` | Drags match `n` onto match `m`.                                                                                                                                                                                                                                   |
| `type <text> [ms]`                   | Types key by key. With `ms`, it waits that long after each key.                                                                                                                                                                                                   |
| `paste <text>`                       | Puts the whole text in with one input event: the fastest typing.                                                                                                                                                                                                  |
| `key <key>`                          | `Enter`, `Escape`, `ArrowDown`, a lowercase letter, or a lowercase letter with `Mod+` or `Mod+Shift+`: `Mod+a`, `Mod+z`, `Mod+Shift+z`.                                                                                                                           |
| `mark`                               | Keeps each note as it is now.                                                                                                                                                                                                                                     |
| `diff [note]`                        | Waits until Obsidian saved the open note, then shows what changed in each note (or one) since the last `mark`. Before the first `mark`, since the fixture. No output: nothing changed.                                                                            |
| `eval <expression>`                  | Runs JavaScript in the test vault window and prints the result.                                                                                                                                                                                                   |
| `errors`                             | The JavaScript errors of the window since the last `errors`.                                                                                                                                                                                                      |
| `shot <file.png> [selector] [n]`     | Brings the window to the front, scrolls match `n` into view, takes a screenshot of the window. The path is absolute, as in the scratchpad. Read the file.                                                                                                         |
| `cli <command> [key=value]`          | Any Obsidian CLI command in the test vault, as `cli command id=budget-planner:insert`.                                                                                                                                                                            |
| `close`                              | Closes the test vault window and takes it off the vault list of Obsidian. It stops with an error when the window does not close, or when no other vault window is open.                                                                                           |

Each Obsidian call stops after 10 seconds with an error.

## Selectors

| Target                                  | Selector                                                                              |
| --------------------------------------- | ------------------------------------------------------------------------------------- |
| Checkbox of a row                       | `tr.row .check` (not `.check`: the `#` header has that class too)                     |
| Name cell                               | `td[title="Bread"] .text`                                                             |
| Any cell of the rows                    | `tr.row td.cell .text`: three per row, name, amount, comment. `n = 3 × row + column`. |
| Comment cell                            | `tr.row .markdown` (a click on a link in it opens the link, not the editor)           |
| Category name                           | `tr.category .text`                                                                   |
| Row, category for a context menu        | `tr.row`, `tr.row.selected`, `tr.category`, `td[title="Naples"]`                      |
| Sort menu                               | `.table-container th.amount`, `th.name`, `th.check`                                   |
| Menu item                               | `.menu .menu-item` (the order of the menu)                                            |
| "New row" of a category, "New category" | `tr.add-row td` (the last one is "New category")                                      |
| Drag handles                            | `.row-drag-handle`, `.category-drag-handle`                                           |
| Totals of a table                       | `.table-container tfoot`                                                              |
| The note text outside the table         | `.cm-line` (a click there moves the focus to the editor, for `Mod+z`)                 |

To list the rows: `eval "[...document.querySelectorAll('.workspace-leaf.mod-active tr.row')].map(tr => tr.querySelector('td[title]').title).join()"`.

## The fixtures

- `Groceries.md`: text above and below the block; categories Food and Home; a checked row; a
  comment with `[[Recipes|for pizza]]`.
- `Subscriptions.md`: rows above the first category (the "No category" group); the name
  `Slack \| Pro`, written with the escaped pipe as in the note.
- `Two blocks.md`: two blocks in one note. Its first block has one category.
- `Trip.md`: three categories, for sort and drag and drop.
- `Plain.md`: no table.

Each fixture is as the plugin writes it. A write that changes nothing gives no `diff` output.

## The run

The run has two passes over all the cases. They differ only in speed:

- **Fast:** `paste`, or `type` with no `ms`, and each next command at once.
- **Slow:** `type <text> 250`, and `sleep 1` between commands.

For each pass:

1. `node $D open`, then `node $D diff`: no output.
2. For each case below: `note` its note, `mark`, the steps, then `diff`. The diff shows the lines
   in **Expect**, and no other line, except one kind: when a name or an amount gets longer or
   shorter than the others, the plugin aligns the column again, and the other rows of the block
   change by spaces only. "No change" means no output. After each group: `node $D errors` gives
   `No errors captured.`
3. After the last case, for each note with a table, `Plain.md` too: `note` it, then `shot` it
   with `.table-container tfoot` as the selector (for `Two blocks.md`, one shot with `n` 0 and one
   with `n` 1), to a path in the scratchpad. Read each picture: the columns are aligned, the
   totals show.

Then `node $D close`, and the report.

### Rows (`Groceries.md`)

1. **Checkbox.** `click 'tr.row .check' 0`, `diff`. Expect: `[ ] | Bread` becomes `[x] | Bread`.
   `click 'tr.row .check' 0` again, `diff`. Expect: no change.
2. **Name, then Enter.** `click 'td[title="Bread"] .text'`, `key Mod+a`, `type 'Rye bread'`,
   `key Enter`. Expect: the new name; the name column of each row of the block is wider.
3. **Amount.** `click 'tr.row td.cell .text' 4` (the amount of Milk), `key Mod+a`,
   `type '12.75'`, `key Enter`. Expect: `12.75`, written as a plain number. Then
   `eval "[...document.querySelectorAll('.workspace-leaf.mod-active tr.row')][1].children[3].title"`.
   Expect: `12.75`, the tooltip of the amount.
4. **Escape.** `click 'td[title="Soap"] .text'`, `key Mod+a`, `type 'Shampoo'`, `key Escape`.
   Expect: no change.
5. **Blur.** `click 'td[title="Cheese"] .text'`, `key Mod+a`, `type 'Brie'`, then
   `click '.cm-line' 0`. Expect: `Brie` in place of `Cheese`.
6. **Enter with no edit.** `click 'td[title="Soap"] .text'`, `key Enter`,
   `click 'tr.category .text' 0`, `key Enter`, `diff`. Expect: no change. Then `click '.cm-line' 0`, `key Mod+z`, `diff`. Expect: `Cheese`
   again, as before case 5. If the undo changes nothing, an Enter added an undo step.
7. **Comment.** `click 'tr.row .markdown' 0`, `type '[[Plain|see]] **soon**'`, `key Enter`.
   Expect: the comment at the end of the line. `shot <path> 'tr.row .markdown' 0` shows a link with
   the text "see" and bold "soon".
8. **Pipe in a name.** `click 'td[title="Milk"] .text'`, `key Mod+a`, `type 'Milk|Oat'`,
   `key Enter`. Expect: `Milk\|Oat` in the note, and the amount of the row stays.

9. **Text in an amount, and a line of text.** Put both in without the table:
   `eval "(() => { const ed = app.workspace.activeEditor.editor; ed.setValue(ed.getValue().replace('Home:', '\\t[ ] | Rent | TBD\\nprose line\\nHome:')); })()"`,
   `mark`, `click 'tr.row .check' 0`. Expect: the checkbox, and `TBD` and `prose line` stay. The
   amount of Rent is `click 'tr.row td.cell .text' 10`: click it, `key Mod+a`, `type '700'`,
   `key Escape`. Expect: `TBD`. Click it, `key Mod+a`, `type '700'`, `key Enter`. Expect: `700`.
   Click it, `key Mod+a`, `type '0'`, `key Enter`. Expect: `0`, not `TBD`.

### Categories (`Subscriptions.md`)

1. **Escape on the group.** `click 'tr.category .text' 0` (it shows "No category"), `key Mod+a`,
   `type 'Home'`, `key Escape`. Expect: no change: no category line on top.
2. **Enter with no edit on the group.** Click it, `key Enter`. Expect: no change; no
   `no-category-name:` line.
3. **Rename the group.** Click it, `key Mod+a`, `type 'Personal'`, `key Enter`. Expect: a
   `Personal:` line above the first row.
4. **Rename a category.** `click 'tr.category .text' 1`, `key Mod+a`, `type 'Job'`, `key Enter`.
   Expect: `Job:` in place of `Work:`.

### Drag and drop (`Trip.md`)

Run this group before the menus: the indexes are those of the fixture.

1. **A row in its category.** `drag '.row-drag-handle' 3 '.row-drag-handle' 2`. Expect: Naples
   above Rome.
2. **A row to another category.** `drag '.row-drag-handle' 5 '.row-drag-handle' 0` (Gelato onto
   Train). Expect: Gelato in Transport, and not in Food.
3. **A category.** `drag '.category-drag-handle' 2 '.category-drag-handle' 0`. Expect: Food with
   its rows on top.
4. **Two tables in one note** (`Two blocks.md`). `drag '.row-drag-handle' 1 '.row-drag-handle' 0`
   (the row of the second block onto the row of the first). Expect: no change: a row does not go
   to another table.

If a `drag` stops with an error after it sent the mouse down, as a timeout, a drag can stay open
in the window: `click '.cm-line' 0` ends it. Then run the case once again, and say so in the
report.

### Menus and sort (`Trip.md`)

1. **New row.** `rclick 'td[title="Naples"]'`, `click '.menu .menu-item' 0`. Expect: a line
   `[ ] |        | 0` at the end of Hotel (a new row has no name and amount 0).
2. **Delete a row.** The new row is selected: `rclick 'tr.row.selected'`,
   `click '.menu .menu-item' 2` ("Delete selected row"). Expect: the line of case 1 is gone.
3. **New category.** `rclick 'tr.category' 1`, `click '.menu .menu-item' 0`. Expect: a line
   `New Category 4:` at the end of the block, and a row `New Row` with amount 0 under it.
4. **Delete a category.** `rclick 'tr.category' 3` (the new one is the last),
   `click '.menu .menu-item' 1`. Expect: the category and its row are gone.
5. **The last category.** In `Two blocks.md`: `rclick 'tr.category' 0`, then
   `eval "document.querySelectorAll('.menu .menu-item')[1].classList.contains('is-disabled')"`,
   then `key Escape`. Expect: `true`, and no change: a table keeps its last category.
6. **Sort.** In `Trip.md`: `rclick '.table-container th.amount'`, `click '.menu .menu-item' 0`
   (ascending). Expect: in each category the rows go from the smallest amount to the largest. The
   categories keep their order.

### Several notes

One case over five notes. Do not `mark` between the notes: `mark` once before the first step.

1. `note Groceries.md`, `click 'td[title="Soap"] .text'`, `key Mod+a`, type `Fast 1` (`Slow 1` in
   the slow pass). No Enter: the field stays open.
2. `note Trip.md`, `click 'td[title="Taxi"] .text'`, `key Mod+a`, type `Cab`, `key Enter`.
3. `note Subscriptions.md`, `click 'tr.row .check' 0`.
4. `note 'Two blocks.md'`, `click 'tr.row td.cell .text' 7` (the amount of Cinema), `key Mod+a`,
   type `16`. No Enter: the field stays open.
5. `note Plain.md`, then `diff`.

Fast pass: each `note` at once after the step before. Slow pass: `sleep 3` before each `note`.

Expect: the four edits, each in its note: `Fast 1` (or `Slow 1`) in place of Soap, `Cab` in place
of Taxi, `[x] | Domain`, `16` for Cinema. Then `note` each of the four notes again, and `shot` it
with the selector of its edited row, as `'td[title="Cab"]'`: the table shows the new value. After
the last one, `diff`: the same output as before (an open writes nothing).

### Edit outside the table (`Trip.md`)

1. Change the block text without the table:
   `eval "(() => { const ed = app.workspace.activeEditor.editor; const n = ed.getValue().split('\n').findIndex(l => l.includes('Train')); ed.setLine(n, ed.getLine(n).replace('120', '130')); })()"`.
   Expect: `shot <path> 'td[title="Train"]'` shows `130` for Train, and the diff has `130`. Then
   `click 'td[title="Train"] .text'`, `key Mod+a`, type `Rail`, `key Enter`. Expect: `Rail` with
   `130`.

### Undo and redo (`Trip.md`)

1. `click 'tr.add-row td' 1` (a new row in the second category of the table). Then
   `click '.cm-line' 0`, `key Mod+z`. Expect: no change. `key Mod+Shift+z`. Expect: the new row
   `[ ] |        | 0` is back.

### Insert a block (`Plain.md`)

1. `click '.cm-line' 3` (the empty last line), then `cli command id=budget-planner:insert`.
   Expect: these lines under `A note with no table.`, and a table in place of them. The command
   writes the text of the setting as it is, so the columns are not aligned:

   ````
   +```budget
   +Category 1:
   +	Rent       | 1000 | Comment
   +	Communal Fees | 100
   +Category 2:
   +	Food    | 500
   +```
   ````

## The report

Give a table: case, fast pass, slow pass, evidence. Evidence is the diff lines of the case, or
"no change". For each failed case give the steps, the diff, the `errors` output and a screenshot
path. Say which cases did not run, and why. Say which steps of this skill were wrong or unclear.

## Common mistakes

| Mistake                                           | What happens                                                                                                           | Do this                                                                                            |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| A `cat` or a `diff` of the note with another tool | Obsidian saves an edit about two seconds later: the file is old.                                                       | `node $D diff`: it waits for the save.                                                             |
| No `mark` before a case                           | The diff shows the changes of the earlier cases too.                                                                   | `mark` before each case.                                                                           |
| `click '.check'`                                  | It clicks the `#` header, and nothing changes.                                                                         | `tr.row .check`.                                                                                   |
| Menus that are not in `.menu`                     | A native menu of macOS is not in the DOM.                                                                              | `open` turns native menus off for the test vault: run it again after a change to the app settings. |
| A screenshot with the raw CLI                     | A window behind another app gives an old picture, or `UnknownVizError`.                                                | `shot`: it brings the window to the front first.                                                   |
| `diff \| sed -n '/Plain/,…'`                      | A range that ends on a note name also ends on a comment with that name.                                                | `diff <note>`.                                                                                     |
| An `obsidian` command with no `vault=`            | It goes to the vault that holds the current folder, else to the vault window that had focus last: a vault of the user. | Each command through `drive.js`.                                                                   |
