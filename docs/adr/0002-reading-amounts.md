# 0002 Reading of an amount

- Status: accepted
- Date: 2026-12-23

## Context

A note keeps an amount as free text. The table removed each character but digits, `.` and `-`, so `12,50` read as `1250` (#70). The text of the plugin follows the language of the app (ADR 0001), a note syncs between devices, and the table itself writes `1.125` with a dot and no grouping. `Intl.NumberFormat` formats numbers but does not read them.

## Options considered

- One rule by the form of the number, the same in each language.
- The separators of the app language. Dropped: one note would give different totals on two devices, and `es` would read `1.125`, which the table writes, as 1125.
- A setting for the decimal mark. Dropped: nobody asked for it, and the plugin settings do not have to sync with the notes.

## Decision

We will read an amount by the form of its number, not by the language of the app. The rules are in [features.md](../features.md) § Block syntax. The table shows each amount in the `en-US` format, and a tooltip on an amount gives the text of the note.

## Consequences

Good: a synced note keeps its totals. What the table writes reads back as the same number.
Bad: `1.200` reads as 1.2 and `1,234` as 1234, whatever the writer meant. Totals of notes with a misread amount change once.

## Invariants

I-10 amended: the tooltip of an amount shows its text too.

## Confirmation

`tests/BudgetCodeParser.test.ts`. That the rule does not follow the language: review only.
