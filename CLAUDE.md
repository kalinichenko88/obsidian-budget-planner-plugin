# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Budget Planner — transforms `budget` code blocks in Obsidian notes into interactive tables with categories, checkboxes, sorting, and auto-summation. Built with Svelte 5, Vite 8, TypeScript, and CodeMirror 6. Plugin ID: `budget-planner`.

## Setup

Requires Node.js >= 22.13. Install dependencies with `npm install`. For local development, symlink `dist/` into your Obsidian vault's `.obsidian/plugins/budget-planner/` directory.

## Commands

```bash
npm run dev              # Development build with watch mode
npm run build            # Production build (outputs to dist/)
npm run test             # Run all tests (Vitest)
npx vitest run path/to/file.test.ts  # Run a single test file
npm run lint             # ESLint check (flat config, v10)
npm run lint:fix         # ESLint auto-fix
npm run format           # Prettier format
npm run format:check     # Prettier check only
npm run typecheck        # Svelte + TypeScript type checking
/release [X.Y.Z]         # Cut a release via the release skill; version derived from
                         # commits when omitted (see docs/release-process.md)
```

## Architecture

### Plugin Lifecycle

`src/main.ts` → exports `BudgetPlannerPlugin` (extends Obsidian `Plugin`).
`src/Plugin.ts` → loads settings, registers a CodeMirror extension (`tableExtension`), registers commands, adds settings tab.

### CodeMirror Integration (Editor Layer)

`src/codeblocks/tableExtension.ts` — StateField-based decoration that detects ` ```budget ``` ` blocks via regex and replaces them with `TableWidget` instances. Uses incremental updates: widget-dispatched changes (tagged with `widgetChangeAnnotation`) and external changes without fence markers use `RangeSet.map()` instead of full rebuild. On a full rebuild it maps the old decoration set through the change and reuses the widget instance whose block text is unchanged, so a live widget keeps its identity (collapsed ranges are skipped, or a deleted widget could be reused by a surviving identical block).

`src/codeblocks/TableWidget.ts` — CodeMirror `WidgetType` that mounts a Svelte `Table` component. Handles bidirectional sync between markdown text and the interactive UI with immediate writes on every store mutation. `eq()` compares `src`, the block text the widget was built from, kept in sync on every write. Position lookup uses two paths: connected DOM uses `posAtDOM` range containment; disconnected DOM (during page navigation / widget teardown) scans the decoration set for the widget's own instance. `destroy()` flushes any dirty store state to the document before `unmount()` to prevent data loss during navigation.

### Parser / Formatter (Data Layer)

`src/codeblocks/BudgetCodeParser.ts` — Parses budget markdown into structured data (`Map<CategoryId, string>` for categories, `Map<CategoryId, TableRow[]>` for rows). Categories are lines ending with `:`, rows must contain `|` separator and use `[x]/[ ] | name | amount | comment` syntax. Lines without `|` are skipped. IDs are generated at parse time with nanoid and not persisted.

`src/codeblocks/BudgetCodeFormatter.ts` — Converts structured data back to column-aligned markdown. Strips trailing colons from category names before adding the `:` marker. Trims trailing whitespace from rows without comments. Skips rows missing both name and amount.

`src/codeblocks/helpers/changesAffectBlockStructure.ts` — Inspects a CodeMirror transaction to determine if inserted or deleted text contains fence markers (` ``` `). Used by `tableExtension` to decide between a full decoration rebuild versus incremental position remapping.

`src/codeblocks/constants.ts` — Shared constants: `BUDGET_BLOCK_REGEX` (multiline, requires closing fence at line start), `widgetChangeAnnotation`, and `registerTableField`/`getTableField` registry for StateField access without circular imports.

### UI Components (Svelte 5)

All in `src/codeblocks/ui/componets/Table/` (note: `componets` typo is intentional in the directory name).

- `Table.svelte` — Root component, sets up Svelte context with stores and actions
- `Head/`, `Row/`, `CategoryRow/`, `CategoryFooter/`, `Footer/` — Table sections
- `AddRow/` — Row insertion UI (includes `Icon/` subcomponent)
- `Editable/` — Inline-editable cell component; `renderMarkdown.ts` renders the comment cell as Markdown

Drag-and-drop reordering of categories and rows is powered by `sortablejs`.

Uses Svelte 5 runes (`$props()`, `$state()`) and context API for dependency injection.

### State Management

Two stores passed via Svelte context:

- **TableStore** — data: categories map + rows map
- **TableStateStore** — UI state: selected row, editing flag

All mutations go through `createStoreActions()` in `src/codeblocks/ui/componets/Table/actions.ts`. Every mutation calls `onTableChange` synchronously (no debounce), which dispatches the formatted markdown to CodeMirror immediately.

### Settings & Commands

`src/settings/` — Plugin settings with configurable default budget block template. `SettingTab` returns declarative definitions from `getSettingDefinitions()` (Obsidian 1.13+, makes settings searchable); `display()` stays as the fallback for the 1.3.5 `minAppVersion`.
`src/commands/` — Command palette integration ("Insert Budget Planner").

## Code Conventions

- Path alias: `@/*` → `src/*`
- Output format: CommonJS (required by Obsidian)
- Svelte strict mode off; Prettier plugin handles Svelte formatting
- `_` prefix for intentionally unused variables
- TypeScript: `strictNullChecks`, `noImplicitAny`, `verbatimModuleSyntax`

## Testing

Tests live in `tests/` (parser/formatter/regex) and co-located with source (`*.test.ts`). Uses Vitest + Testing Library Svelte. Key test files:

- `tests/BudgetCodeParser.test.ts`
- `tests/BudgetCodeFormatter.test.ts`
- `tests/BudgetBlockRegex.test.ts`
- `tests/changesAffectBlockStructure.test.ts`
- `src/codeblocks/helpers/generateId.test.ts`
- `src/codeblocks/ui/componets/Table/Editable/renderMarkdown.test.ts` (late render, rejected and throwing render, failure after cleanup, child component cleanup)
- `tests/TableWidget.test.ts` (position lookup, blur-during-navigation writes, destroy flush, trailing newline, widget reuse)

## CI/CD

GitHub Actions runs lint, typecheck, and test in parallel on every push. Release workflow triggers on semver tag push (pattern `[0-9]*.[0-9]*.[0-9]*`), verifies the tag is on master, builds, extracts the matching section from `CHANGELOG.md` via `scripts/extract-release-notes.awk`, and publishes a GitHub release with that section as the body. `vite.config.js` derives minification and sourcemaps from Vite's `mode` (and pins `NODE_ENV=production` for it), so `npm run build` from a clean checkout reproduces the released `main.js` byte for byte no matter what the build environment presets — Obsidian's reviewer diffs its own build against the release asset. `npm run dev` opts into the dev build via `--mode development`. Each release attaches only `main.js` and `manifest.json` (Obsidian's reviewer flags any other asset as unsupported) and records a build-provenance attestation for `main.js` via `actions/attest-build-provenance`.
