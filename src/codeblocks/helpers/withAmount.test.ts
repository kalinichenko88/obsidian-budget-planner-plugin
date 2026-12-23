import { expect, test } from 'vitest';

import type { TableRow } from '../models';
import { withAmount } from './withAmount';

const ROW: TableRow = {
  id: 'r1',
  checked: false,
  name: 'Rent',
  amount: 0,
  amountText: 'TBD',
  comment: '',
};

test('a different amount drops the text', () => {
  expect(withAmount(ROW, 700, ROW)).toEqual({ ...ROW, amount: 700, amountText: undefined });
});

test('the amount at the start of the edit, as after Escape, brings its text back', () => {
  expect(withAmount(withAmount(ROW, 700, ROW), 0, ROW)).toEqual(ROW);
});

test('a later edit does not bring the text back', () => {
  const saved = withAmount(ROW, 700, ROW);

  expect(withAmount(saved, 0, saved).amountText).toBeUndefined();
});
