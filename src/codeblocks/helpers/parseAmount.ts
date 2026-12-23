/** Reads the number in the text of an amount cell, `0` when there is none. */
export function parseAmount(text: string): number {
  const amount = parseFloat(text.replaceAll(/[^\d.-]/g, ''));

  return isNaN(amount) ? 0 : amount;
}
