import { afterEach, expect, test } from 'vitest';

import { setLanguage } from '@/i18n';

import { getDefaultSettings } from './defaultSettings';

afterEach(() => {
  setLanguage('en');
});

// The plugin sets the language in onload, after this module has loaded.
test('the default block follows a language set after the import', () => {
  setLanguage('ru');

  expect(getDefaultSettings().defaultBudgetBlock).toMatch(/^Категория 1:\n/);
});
