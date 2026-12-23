# Contributing

## Setup

You need Node.js 22.13 or later and npm 10 or later.

```bash
npm install
npm run dev
```

`npm run dev` builds the plugin into `dist/` and builds it again on each change. To try the build in Obsidian, link `dist/` into a vault as its `.obsidian/plugins/budget-planner/` folder:

```bash
ln -s "$PWD/dist" /path/to/vault/.obsidian/plugins/budget-planner
```

Then enable **Budget Planner** in **Settings → Community plugins**.

No test mounts a Svelte component, so check a change to the table in Obsidian. In Claude Code, `/manual-test` does it on macOS: it opens a test vault with the plugin and clicks through the table. It needs Obsidian from an installer of 1.12.7 or later, with **Settings → General → Command line interface** on, its `obsidian` command registered on PATH, and one of your vaults open.

## The check

CI runs these three commands on every push. Run them before you open a pull request:

```bash
npm run lint       # ESLint, with the Prettier format check
npm run typecheck  # svelte-check
npm run test       # Vitest
```

`npm run lint:fix` and `npm run format` apply the automatic fixes. Tests live in `tests/` and next to the source files as `*.test.ts`.

## Pull requests

1. Fork the repository and make a branch from `master`.
2. Write each commit subject as `type: sentence` or `type(scope): sentence`, for example `fix: stop a pipe in the Name column from destroying the amount`. The release reads the types (`feat`, `fix`, `chore` and others) to choose the next version.
3. Open the pull request against `master`.

## Architecture

The layers of the plugin, and how the table and the note stay in sync, are described in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Release

The maintainer cuts each release with the `/release` skill in Claude Code. The steps are in [docs/release-process.md](docs/release-process.md).
