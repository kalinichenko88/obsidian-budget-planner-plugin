import { StateField, RangeSetBuilder, type ChangeDesc, type EditorState } from '@codemirror/state';
import { EditorView, Decoration, type DecorationSet } from '@codemirror/view';

import { TableWidget } from './TableWidget';
import { BudgetCodeParser } from './BudgetCodeParser';
import { BUDGET_BLOCK_REGEX, widgetChangeAnnotation, registerTableField } from './constants';
import { changesAffectBlockStructure } from './helpers/changesAffectBlockStructure';

const tableField = StateField.define<DecorationSet>({
  create(s) {
    return buildDeco(s);
  },
  update(old, tr) {
    if (!tr.docChanged) return old;

    // Widget dispatched this change — data already in sync, just remap positions
    if (tr.annotation(widgetChangeAnnotation)) {
      return old.map(tr.changes);
    }

    // External change outside every block that doesn't touch block fences — positions shift only
    if (!changesAffectBlockStructure(tr) && !changesTouchDecorations(old, tr.changes)) {
      return old.map(tr.changes);
    }

    return buildDeco(tr.state, old, tr.changes);
  },
  provide: (f) => EditorView.decorations.from(f),
});

function changesTouchDecorations(set: DecorationSet, changes: ChangeDesc): boolean {
  let touches = false;
  changes.iterChangedRanges((fromA, toA) => {
    set.between(fromA, toA, () => {
      touches = true;

      return false;
    });
  });

  return touches;
}

function buildDeco(
  state: EditorState,
  oldSet?: DecorationSet,
  changes?: ChangeDesc
): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();

  // Old widgets keyed by the post-change start of their block. Association 1
  // puts text inserted at a block's start before the key. A deleted block maps
  // to the start of the block after it and comes first, so the later one wins.
  const oldByFrom = new Map<number, TableWidget>();
  if (oldSet && changes) {
    const iter = oldSet.iter();
    while (iter.value) {
      const w = (iter.value.spec as { widget?: unknown }).widget;
      if (w instanceof TableWidget) {
        oldByFrom.set(changes.mapPos(iter.from, 1), w);
      }
      iter.next();
    }
  }

  const regex = new RegExp(BUDGET_BLOCK_REGEX.source, BUDGET_BLOCK_REGEX.flags);
  for (const match of state.doc.toString().matchAll(regex)) {
    const [full, inner] = match;
    const { categories, rows, notes } = new BudgetCodeParser(inner).parse();

    // Reuse the old widget when the block text is the same, so that callbacks
    // captured in toDOM() find their widget by `spec.widget === this` in
    // findCurrentPosition(), and CodeMirror keeps its DOM.
    const prior = oldByFrom.get(match.index);
    const widget = prior?.src === full ? prior : new TableWidget(categories, rows, full, notes);

    builder.add(
      match.index,
      match.index + full.length,
      Decoration.replace({ widget, block: true })
    );
  }

  return builder.finish();
}

registerTableField(tableField);

export const tableExtension = [tableField];
