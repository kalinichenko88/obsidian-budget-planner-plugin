/** Reads the number in the text of an amount cell, `0` when there is none. */
export function parseAmount(text: string): number {
  // A plain number, also in the exponent form that `toString()` gives.
  const plain = Number(text);
  if (Number.isFinite(plain)) return plain;

  const amount = parseFloat(text.replaceAll(/[^\d.-]/g, ''));

  return isNaN(amount) ? 0 : amount;
}
