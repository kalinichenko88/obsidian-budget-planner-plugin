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
/manual-test             # Click through the plugin in Obsidian with a test vault
```

## Architecture

Before a spec, a plan or the first edit of a new feature, read [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md). At the start of a new feature, and for a decision, load `craft:architecture`.

## Code Conventions

- Path alias: `@/*` → `src/*`
- Output format: CommonJS (required by Obsidian)

## Testing

Tests live in `tests/` and co-located with source (`*.test.ts`). Uses Vitest in Node, with no DOM: no test mounts a Svelte component. The `manual-test` skill checks the table in Obsidian on macOS: run it after a change to `src/codeblocks/`. Key test files:

- `tests/BudgetCodeParser.test.ts`
- `tests/BudgetCodeFormatter.test.ts`
- `tests/BudgetBlockRegex.test.ts`
- `tests/changesAffectBlockStructure.test.ts`
- `src/codeblocks/helpers/generateId.test.ts`
- `src/codeblocks/ui/componets/Table/Editable/renderMarkdown.test.ts` (late render, rejected and throwing render, failure after cleanup, child component cleanup)
- `src/codeblocks/ui/componets/Table/DragAndDrop/sortable.test.ts` (DOM put back before a move, drop at its own place, row group per table)
- `tests/TableWidget.test.ts` (position lookup, blur-during-navigation writes, destroy flush, trailing newline, widget reuse)

## CI/CD

GitHub Actions runs lint, typecheck, and test in parallel on every push. Release workflow triggers on semver tag push (pattern `[0-9]*.[0-9]*.[0-9]*`) and verifies the tag is on master; the last paragraph of [`docs/release-process.md` § Flow](docs/release-process.md#flow) gives the rest of its steps. `vite.config.js` derives minification and sourcemaps from Vite's `mode` (and pins `NODE_ENV=production` for it), so `npm run build` from a clean checkout reproduces the released `main.js` byte for byte no matter what the build environment presets — Obsidian's reviewer diffs its own build against the release asset. `npm run dev` opts into the dev build via `--mode development`. A release attaches only `main.js` and `manifest.json` because Obsidian's reviewer flags any other asset as unsupported.
