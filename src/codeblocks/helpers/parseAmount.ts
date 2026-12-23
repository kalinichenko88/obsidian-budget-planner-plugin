/** Reads the number in the text of an amount cell, `0` when there is none. */
export function parseAmount(text: string): number {
  // The form that `toString()` gives a very large or a very small number.
  if (/^-?[\d.]+e[+-]\d+$/.test(text)) return Number(text);

  const amount = parseFloat(text.replaceAll(/[^\d.-]/g, ''));

  return isNaN(amount) ? 0 : amount;
}
