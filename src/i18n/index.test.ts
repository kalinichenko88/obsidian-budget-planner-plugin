import { afterEach, expect, test, vi } from 'vitest';

import { setLanguage, t } from './index';

// A dictionary that lacks a key: the real ones have every key.
vi.mock('./ru', () => {
  return { RU: { newRow: 'Новая строка' } };
});

afterEach(() => {
  setLanguage('en');
});

// First in the file: no test has set a language yet.
test('t gives English before a language is set', () => {
  expect(t('newRow')).toBe('New row');
});

test('t gives the string in the language of the app', () => {
  setLanguage('es');

  expect(t('newRow')).toBe('Nueva fila');
});

test('t gives English for a language with no dictionary', () => {
  setLanguage('pt-BR');

  expect(t('newRow')).toBe('New row');
});

test('t gives English for a key that the dictionary lacks', () => {
  setLanguage('ru');

  expect(t('newRow')).toBe('Новая строка');
  expect(t('newCategory')).toBe('New category');
});
