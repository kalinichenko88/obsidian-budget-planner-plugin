import type { EN } from './en';

export const RU: Partial<typeof EN> = {
  commandInsertBlock: 'Вставить блок бюджета',
  settingDefaultBlockName: 'Значение блока бюджета по умолчанию',
  settingDefaultBlockPlaceholder: 'Категория:\n\t[ ] | статья | 0 | комментарий',
  defaultBlock:
    'Категория 1:\n' +
    '\tАренда | 1000 | Комментарий\n' +
    '\tКоммунальные услуги | 100\n' +
    'Категория 2:\n' +
    '\tЕда | 500',
  sortAscending: 'Сортировать по этому столбцу (по возрастанию)',
  sortDescending: 'Сортировать по этому столбцу (по убыванию)',
  columnName: 'Название',
  columnAmount: 'Сумма',
  columnComment: 'Комментарий',
  newRow: 'Новая строка',
  newCategory: 'Новая категория',
  deleteSelectedRow: 'Удалить выбранную строку',
  deleteCategory: 'Удалить категорию и все строки',
  toggleRowCheckbox: 'Переключить отметку строки',
  editComment: 'Изменить комментарий',
  count: 'КОЛИЧЕСТВО:',
  sum: 'ИТОГО:',
  noCategory: 'Без категории',
  unchecked: 'НЕ ОТМЕЧЕНО:',
  newRowName: 'Новая строка',
  newCategoryName: 'Новая категория',
};
