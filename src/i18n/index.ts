import { EN } from './en';
import { ES } from './es';
import { RU } from './ru';
import { UK } from './uk';

export type TranslationKey = keyof typeof EN;

// Plugin.onload calls it before anything reads a string. A t() call at module
// load runs before it, and gives English.
export const setLanguage = (language: string): void => {
  dictionary = dictionaries.get(language) ?? {};
};

export const t = (key: TranslationKey): string => {
  return dictionary[key] ?? EN[key];
};

const dictionaries = new Map<string, Partial<typeof EN>>([
  ['es', ES],
  ['ru', RU],
  ['uk', UK],
]);

let dictionary: Partial<typeof EN> = {};
