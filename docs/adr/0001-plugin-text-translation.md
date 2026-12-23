# 0001 Translation of the plugin's text

- Status: accepted
- Date: 2026-12-23

## Context

All the text of the plugin was in English: about 20 strings in the table, its menus, the command and the setting (#7). Obsidian gives a plugin the app language through `getLanguage()`, public API since 1.8.7. It gives no API for the translations of a plugin. The app translates its own UI with a global `i18next`, which is not in `obsidian.d.ts`. The `minAppVersion` of the plugin is 1.3.5.

## Options considered

- Own dictionaries in a module `src/i18n/`, which imports nothing. `Plugin.onload` reads `getLanguage()` and gives it to `setLanguage`.
- The same dictionaries, but `src/i18n/` reads `getLanguage()` itself when it loads: no setup call. Dropped: each test that imports `actions.ts` or a component must then mock `obsidian`, which has no runtime module, and the logic layer gets a dependency on the platform.
- Obsidian's global `i18next` for the 4 strings that have a key with the same meaning. Dropped: it is not public API, its `table.*` keys are not in Obsidian 1.3 and 1.4, and a language with no dictionary of the plugin would show 4 translated strings and 16 English ones.
- Dictionaries inside `codeblocks`, exported through its `index.ts`. Dropped: `settings` and `commands` would depend on the table module only for text.

## Decision

We will keep the text in `src/i18n/`: `en.ts` holds every string and gives the keys, and `ru.ts`, `uk.ts` and `es.ts` are `Partial<typeof EN>`. `t(key)` gives English for a language with no dictionary and for a key that a dictionary lacks. `Plugin.onload` calls `setLanguage` before it loads the settings. An app older than 1.8.7 gets English. The text that the plugin writes into the note, as the name of a new row, also follows the app language.

## Consequences

Good: one place for each string. A new language is one file and one line. The module runs in a plain Node test. No new dependency.
Bad: a string that a module computes when it loads stays English, because the language is set later. A new string needs a line in each dictionary, or it shows in English. Each string of the UI needs a key.

## Invariants

I-13 added: `src/i18n/` imports no package and no other module. I-9 amended: its check covers `i18n`.

## Confirmation

The check of I-13 and I-9. `src/i18n/index.test.ts` for the fallback to English, `src/settings/defaultSettings.test.ts` for a language set after the modules load. That each string goes through `t()`: review only.
