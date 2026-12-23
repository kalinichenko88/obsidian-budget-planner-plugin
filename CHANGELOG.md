# Changelog

All notable changes to this project are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.4.1] - 2026-12-23

### Fixed

- The plugin now loads on iOS and iPadOS versions below 16.4.

### Under the hood

- Cleared the warnings from the Obsidian catalog review and added a lint check against the regex syntax that older iOS cannot read.

## [1.4.0] - 2026-12-23

### Added

- The plugin now speaks English, Russian, Ukrainian and Spanish, following the language of the Obsidian app. New rows, categories and blocks get default names in that language. Before Obsidian 1.8.7 the text stays in English.

### Fixed

- Amounts with a decimal comma or thousands separators are now read correctly, and the hyphen of a word is no longer read as a minus sign.
- Text in a `budget` block that the table cannot show is now kept when you edit the table. Text written in an amount stays in the note until you change that amount, and shows in a tooltip.
- A table now updates when its block is edited outside the table, and appears as you type a new block.
- Rows above the first category are no longer moved under a "no category" line, and dragging a category above an empty one no longer fails.
- Footer sums stay inside the Amount column, and table borders are softer and follow your theme.

### Under the hood

- Rebuilt drag and drop, updated dependencies, and refreshed the tests and documentation.

## [1.3.0] - 2026-07-27

### Added

- Comments now render inline markdown in editing view — wikilinks, external links, bold, and tags all display formatted, and links are clickable. Requires Obsidian 1.3.5 or later.

### Fixed

- A `|` typed in the Name column no longer swallows the amount and resets it to 0. Pipes inside comments were already safe and stay that way.
- Screen readers now announce links inside a comment as links instead of reading the whole cell as a button.
- Clicking anywhere in a comment cell starts editing again, matching every other column. When a rendered link fills the cell, a pencil appears on hover as the way in.

### Under the hood

- Pinned the Obsidian dependency for reproducible builds and refreshed the README to match actual plugin behavior.

## [1.2.8] - 2026-07-25

### Fixed

- Plugin settings are now searchable from Obsidian's settings search on version 1.13 and later.
- Production builds no longer depend on the ambient build environment, so the released `main.js` reproduces byte for byte from a clean checkout.
- Cleared the remaining Obsidian plugin review warnings around typing, DOM helpers, and dependency declarations.

### Under the hood

- Releases now attach only `main.js` and `manifest.json` with a build-provenance attestation, and stale repository templates were removed.

## [1.2.7] - 2026-07-25

### Fixed

- Removed the author email from the plugin manifest to satisfy Obsidian's plugin review bot; contact details remain available via the author link.

## [1.2.6] - 2026-07-25

### Fixed

- Restored type compatibility with the Obsidian plugin review bot in the shared constants module.

### Under the hood

- Upgraded build tooling and refreshed core dependencies, simplified the editor widget's position syncing (behavior-preserving), and reworked the release process into a skill with a local verification gate.

## [1.2.5] - 2026-04-20

### Fixed

- Budget tables no longer lose unsaved changes when navigating away from the page while a table is open.

## [1.2.4] - 2026-04-12

### Fixed

- Plugin commands now use sentence case and no longer include the plugin name as a prefix, matching Obsidian's style guidelines.
- Settings placeholder text now uses sentence case.
- The `authorUrl` in the manifest now points to the author's GitHub profile instead of the plugin repository.
- Internal cleanup: voided unhandled promise from `unmount()` in widget teardown, removed redundant type assertions, and fixed CodeMirror type usage to satisfy the Obsidian review bot.

## [1.2.3] - 2026-04-12

### Fixed

- Budget blocks in files saved with Windows-style line endings (CRLF) are now parsed and formatted correctly.

### Under the hood

- Added ESLint Unicorn plugin with code-quality rules and auto-fixed existing violations; updated CI actions to latest major versions; pinned the release command to the Sonnet model.

## [1.2.2] - 2026-04-12

### Added

- Long text in Name and Comment cells is now truncated with an ellipsis to keep the table layout tidy.

### Fixed

- Header and footer labels no longer wrap on small screens; the footer label and value now stack vertically on mobile.

### Under the hood

- Plugin releases now include a ZIP archive for easier manual installation; updated install docs and CI workflow accordingly.

## [1.2.1] - 2026-04-11

### Changed

- **Breaking:** Plugin ID renamed from `obsidian-budget-planner-plugin` to `budget-planner` to meet Community Plugin submission rules. Existing manual installs need to rename their plugin folder in `.obsidian/plugins/`.
- Editing is noticeably snappier: the editor now applies incremental updates instead of reparsing the whole document on every keystroke.
- The default budget block template now shows a realistic budget example instead of generic sample text.

### Fixed

- Prevented data loss when switching files mid-edit — changes are now synced to the document immediately rather than on teardown.
- Category names ending with `:` no longer get corrupted into `::` on round-trips through the parser.
- Lines missing the `|` separator no longer produce phantom rows in the table.
- Inline triple backticks in row names or comments no longer prematurely close the budget block.
- Undo, drag-and-drop, and column sorting now correctly refresh cell contents instead of showing stale data.
- Pressing Escape while editing no longer triggers an extra save.
- The "Delete category" context menu item now updates correctly after adding a second category.
- Checkbox state no longer visually resets when rows are reordered.
- The cursor can now move below a budget block at the end of a document.
- Inserting a budget block now adds a trailing newline so the cursor lands on a fresh line.
- Trailing whitespace is no longer written out in rows without comments.

### Under the hood

- Upgraded core tooling (Vite 8, TypeScript 6, ESLint 10, Vitest 4) and refreshed dependencies, refactored internal state management and decoration updates, expanded test coverage, and rebuilt the release workflow around a `/release` Claude Code slash command with automated CHANGELOG extraction.

[1.4.1]: https://github.com/kalinichenko88/obsidian-budget-planner-plugin/compare/1.4.0...1.4.1
[1.4.0]: https://github.com/kalinichenko88/obsidian-budget-planner-plugin/compare/1.3.0...1.4.0
[1.3.0]: https://github.com/kalinichenko88/obsidian-budget-planner-plugin/compare/1.2.8...1.3.0
[1.2.8]: https://github.com/kalinichenko88/obsidian-budget-planner-plugin/compare/1.2.7...1.2.8
[1.2.7]: https://github.com/kalinichenko88/obsidian-budget-planner-plugin/compare/1.2.6...1.2.7
[1.2.6]: https://github.com/kalinichenko88/obsidian-budget-planner-plugin/compare/1.2.5...1.2.6
[1.2.5]: https://github.com/kalinichenko88/obsidian-budget-planner-plugin/compare/1.2.4...1.2.5
[1.2.4]: https://github.com/kalinichenko88/obsidian-budget-planner-plugin/compare/1.2.3...1.2.4
[1.2.3]: https://github.com/kalinichenko88/obsidian-budget-planner-plugin/compare/1.2.2...1.2.3
[1.2.2]: https://github.com/kalinichenko88/obsidian-budget-planner-plugin/compare/1.2.1...1.2.2
[1.2.1]: https://github.com/kalinichenko88/obsidian-budget-planner-plugin/compare/1.2.0...1.2.1
