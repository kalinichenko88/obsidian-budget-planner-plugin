import type { Text, Transaction } from '@codemirror/state';

const FENCE = '```';

export function changesAffectBlockStructure(tr: Transaction): boolean {
  let affects = false;
  tr.changes.iterChanges((fromA, toA, fromB, toB) => {
    if (affects) {
      return;
    }

    // Whole lines, not only the changed text: typing "budget" after "```"
    // adds no fence, but it makes a block.
    affects =
      changedLines(tr.startState.doc, fromA, toA).includes(FENCE) ||
      changedLines(tr.state.doc, fromB, toB).includes(FENCE);
  });

  return affects;
}

function changedLines(doc: Text, from: number, to: number): string {
  return doc.sliceString(doc.lineAt(from).from, doc.lineAt(Math.max(from, to - 1)).to);
}
