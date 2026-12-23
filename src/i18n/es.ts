import type { EN } from './en';

export const ES: Partial<typeof EN> = {
  commandInsertBlock: 'Insertar bloque de presupuesto',
  settingDefaultBlockName: 'Valor predeterminado del bloque de presupuesto',
  settingDefaultBlockPlaceholder: 'Categoría:\n\t[ ] | concepto | 0 | comentario',
  defaultBlock:
    'Categoría 1:\n' +
    '\tAlquiler | 1000 | Comentario\n' +
    '\tSuministros | 100\n' +
    'Categoría 2:\n' +
    '\tComida | 500',
  sortAscending: 'Ordenar por esta columna (ascendente)',
  sortDescending: 'Ordenar por esta columna (descendente)',
  columnName: 'Nombre',
  columnAmount: 'Importe',
  columnComment: 'Comentario',
  newRow: 'Nueva fila',
  newCategory: 'Nueva categoría',
  deleteSelectedRow: 'Eliminar la fila seleccionada',
  deleteCategory: 'Eliminar la categoría y todas sus filas',
  toggleRowCheckbox: 'Marcar o desmarcar la fila',
  editComment: 'Editar comentario',
  count: 'CANTIDAD:',
  sum: 'TOTAL:',
  noCategory: 'Sin categoría',
  unchecked: 'SIN MARCAR:',
  newRowName: 'Nueva fila',
  newCategoryName: 'Nueva categoría',
};
