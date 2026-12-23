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
  const docText = state.doc.toString();

  // Old widgets in document order, each with the post-change start of its
  // block. Association 1 puts text inserted at a block's start before it.
  const unused: Array<{ widget: TableWidget; from: number }> = [];
  if (oldSet && changes) {
    const iter = oldSet.iter();
    while (iter.value) {
      const w = (iter.value.spec as { widget?: unknown }).widget;
      if (w instanceof TableWidget) {
        unused.push({ widget: w, from: changes.mapPos(iter.from, 1) });
      }
      iter.next();
    }
  }

  const regex = new RegExp(BUDGET_BLOCK_REGEX.source, BUDGET_BLOCK_REGEX.flags);
  let m: RegExpExecArray | null;
  while ((m = regex.exec(docText)) !== null) {
    const [full, inner] = m;
    const from = m.index;
    const to = from + full.length;

    const parser = new BudgetCodeParser(inner);
    const { categories, rows } = parser.parse();

    // Reuse an old widget with the same text: callbacks captured in toDOM()
    // find their widget by `spec.widget === this` in findCurrentPosition(),
    // and a new widget equal to an old one would take over the old DOM. The
    // one that starts here goes first: a deleted block maps to the start of
    // the block after it and comes before it. A replace moves the start, so
    // then the first unused one goes.
    const same = unused.filter((o) => {
      return o.widget.src === full;
    });
    const prior =
      same.findLast((o) => {
        return o.from === from;
      }) ?? same[0];
    if (prior) {
      unused.splice(unused.indexOf(prior), 1);
    }
    const widget = prior?.widget ?? new TableWidget(categories, rows, full);

    builder.add(
      from,
      to,
      Decoration.replace({
        widget,
        block: true,
      })
    );
  }
  return builder.finish();
}

registerTableField(tableField);

export const tableExtension = [tableField];
