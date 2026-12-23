# Features

- Plain markdown storage: the table is a `budget` code block that you can edit by hand.
- Categories, each with its row count and sum. The category totals show when the block has more than one category.
- Click the checkbox of a row to mark it as paid. The totals also show the count and the sum of the unchecked rows.
- Inline editing of the name, the amount and the comment. Enter saves, Escape cancels.
- Comments render inline markdown in editing view: wikilinks, external links, bold and tags.
- Drag a row by its grip handle to move it in its category or to another category. Drag a category by its grip handle to reorder the categories.
- Right-click a column header (`#`, `Name`, `Amount`) to sort the rows in every category.
- Right-click a row to add a row or a category, or to delete the row. Right-click a category to add a category, or to delete the category and all its rows.
- On each change, the plugin writes the block again with aligned columns.
- The plugin settings hold the template of a new block.
- The plugin shows its text in the language of the app: English, Russian, Ukrainian or Spanish. Any other language, and Obsidian before 1.8.7, gets English. The names of a new row and a new category, and the default template, follow the language too. A block that is already in a note keeps its text. The amounts always use the `1,234.5` format.

## Block syntax

```budget
Online Services:
	[x] | Spotify   | 4.99
	[ ] | Youtube   | 16.99
	[ ] | 1Password | 6.95
Entertainment:
	[ ] | Netflix   | 12.99 | Family plan
```

- A line that ends with `:` starts a category, unless the line starts with a tab.
- Rows above the first category line go into a group of their own, with no category line. The table shows it first, with the name "No category" in the language of the app. When you rename the group, or move a category above it, the plugin writes a category line for it: `no-category-name:` until you rename it. While no category is above the group, it leaves the note when it has no rows left.
- A row has the cells `[x] | name | amount | comment`, split by `|`. The checkbox (`[x]` or `[ ]`) and the comment are optional.
- The comment is all the rest of the line after the amount, so you can use `|` in it, for example in `[[Note|alias]]`.
- To put `|` in a name by hand, write `\|`. When you type `|` in the table, the plugin does this for you.
- The table does not show any other line without `|`, for example a note to yourself. The plugin keeps such a line in the block, below the row or the category line above it. The line moves with that row or category. When you delete the row, the line stays. When you delete the category, the lines in it go too. For the "No category" group, the lines that are below none of its rows stay, at the top of the block. Empty lines go on the first change.
- In the amount, the table reads the first number of the text, and `-` before it makes it negative. A hyphen between two letters does not: `Wi-Fi 30` is `30`. With no number, or with no amount, the table shows `0`. These rules do not follow the language of the app:
  - With both `.` and `,`, the last of the two is the decimal mark: `1.234,56` and `1,234.56` are the same number.
  - One dot is always the decimal mark: `1.200` is `1.2`.
  - One comma separates thousands in the form `1,234` only. Else it is the decimal mark: `12,50` is `12.5`, and `0,125` is `0.125`.
  - A repeated `.` or `,` separates thousands: `1.200.000`. A space or an apostrophe between a digit and three digits does too, when no `.` or `,` of the number comes before it: `1 234,56`.
  - A `.` or a `,` right before the first digit starts the number: `.5` and `CHF .50` are `0.5`. After a letter, `₨` or `/` it does not: `Rs.500` and `S/.500` are `500`, and `CHF.50` is `50`.
- The note keeps the text of the amount as you typed it, as `$500` or `TBD`, until you give the row a different amount in the table. In place of an empty amount, the plugin writes `0`. Point at an amount to see that text.

## Adding a new code block

Use the command palette (**Cmd+P** on macOS or **Ctrl+P** on Windows/Linux) and run `Budget Planner: Insert budget block`.

![adding-block](assets/adding-block.gif)

## Adding a new row

![adding-row](assets/adding-row.gif)

## Adding a new category

![adding-new-category](assets/adding-new-category.gif)

## Sorting by column

![sorting-by-column](assets/sorting-by-column.gif)
