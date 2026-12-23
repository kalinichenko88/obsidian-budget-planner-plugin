import type { EN } from './en';

export const UK: Partial<typeof EN> = {
  commandInsertBlock: 'Вставити блок бюджету',
  settingDefaultBlockName: 'Типове значення блоку бюджету',
  settingDefaultBlockPlaceholder: 'Категорія:\n\t[ ] | стаття | 0 | коментар',
  defaultBlock:
    'Категорія 1:\n' +
    '\tОренда | 1000 | Коментар\n' +
    '\tКомунальні послуги | 100\n' +
    'Категорія 2:\n' +
    '\tЇжа | 500',
  sortAscending: 'Сортувати за цим стовпцем (за зростанням)',
  sortDescending: 'Сортувати за цим стовпцем (за спаданням)',
  columnName: 'Назва',
  columnAmount: 'Сума',
  columnComment: 'Коментар',
  newRow: 'Новий рядок',
  newCategory: 'Нова категорія',
  deleteSelectedRow: 'Видалити вибраний рядок',
  deleteCategory: 'Видалити категорію та всі рядки',
  toggleRowCheckbox: 'Перемкнути позначку рядка',
  editComment: 'Редагувати коментар',
  count: 'КІЛЬКІСТЬ:',
  sum: 'РАЗОМ:',
  noCategory: 'Без категорії',
  unchecked: 'НЕ ПОЗНАЧЕНО:',
  newRowName: 'Новий рядок',
  newCategoryName: 'Нова категорія',
};
