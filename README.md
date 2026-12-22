# Budget Planner

[![Code Quality](https://github.com/kalinichenko88/obsidian-budget-planner-plugin/actions/workflows/quality.yml/badge.svg)](https://github.com/kalinichenko88/obsidian-budget-planner-plugin/actions/workflows/quality.yml)
[![Release](https://github.com/kalinichenko88/obsidian-budget-planner-plugin/actions/workflows/release.yml/badge.svg)](https://github.com/kalinichenko88/obsidian-budget-planner-plugin/actions/workflows/release.yml)

Budget Planner is an Obsidian plugin for people who plan a budget in their notes. It turns a `budget` code block into an editable table with categories, checkboxes and totals. The block stays plain markdown, so you can also edit it by hand.

![A budget table in the light and the dark theme: two categories with row counts and sums, and the right-click menu of a row](docs/assets/screenshot.png)

## Quick start

1. In Obsidian, open **Settings → Community plugins → Browse**, search for **Budget Planner** ([plugin page](https://community.obsidian.md/plugins/budget-planner)), then install and enable it.
2. Open a note. In the command palette (**Cmd+P** on macOS, **Ctrl+P** on Windows and Linux), run **Budget Planner: Insert budget block**.
3. Edit the table, or write the block by hand:

```budget
Online Services:
	[x] | Spotify   | 4.99
	[ ] | Youtube   | 16.99
	[ ] | 1Password | 6.95
Entertainment:
	[ ] | Netflix   | 12.99 | Family plan
```

A line that ends with `:` starts a category. A row is `[x] | name | amount | comment`. Click a checkbox to mark the row as paid.

The table shows in editing view (Live Preview and Source mode). In Reading view, the block stays a plain code block.

All features and the full block syntax are in [docs/features.md](docs/features.md).

## Manual install

1. Download `main.js` and `manifest.json` from the latest [GitHub release](https://github.com/kalinichenko88/obsidian-budget-planner-plugin/releases).
2. In your vault, create the folder `.obsidian/plugins/budget-planner/` and put both files in it.
3. Reload Obsidian.
4. Enable the plugin in **Settings → Community plugins**.

## Contributing

To set up the project, run the checks and send a pull request, read [CONTRIBUTING.md](CONTRIBUTING.md).

## Support

To report a problem, [open an issue](https://github.com/kalinichenko88/obsidian-budget-planner-plugin/issues).

## License

[MIT](LICENSE)
