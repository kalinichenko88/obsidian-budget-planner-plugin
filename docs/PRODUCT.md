# Product

## What it is, and for whom

Budget Planner is an Obsidian community plugin for people who plan a budget in their notes. It turns a `budget` code block into an editable table with categories, checkboxes and totals. The block stays plain markdown, so the user can also edit it by hand.

The plugin is free and open source, under the MIT license. It has 1111 downloads in Obsidian's `community-plugin-stats.json` on 2026-12-23.

## Direction

- The budget lives in the note as a plain markdown code block. The table edits that text. The user can edit it by hand, and in Reading view it stays a plain code block.
- The current goal is the milestone **M1 · Editable UI**: the user edits the whole budget in the table, in the language of the app. The milestone on GitHub lists what it needs.

## What it will not do

Nothing recorded yet.

## Constraints

- **Obsidian versions.** `minAppVersion` is 1.3.5 since release 1.3.0: the markdown in comments needs it. The settings search needs Obsidian 1.13; older apps get the same setting without the search.
- **Platforms.** The plugin runs on desktop and on mobile (`isDesktopOnly` is `false`).
- **The community directory.** A release attaches only `main.js` and `manifest.json`, and `npm run build` from a clean checkout must give the released `main.js` byte for byte: Obsidian's review compares its own build with the release asset. `CLAUDE.md` § CI/CD gives the details.
- **Data.** The plugin's own code makes no network request, and its data stays in the vault: the budget in the note, the settings in the plugin's data file. Obsidian's Markdown renderer shows the comments, so a remote image in a comment loads as it does in a note.

## Open questions

None recorded yet.

## Decisions

None recorded yet.
