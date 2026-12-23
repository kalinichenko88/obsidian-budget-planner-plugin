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
  const regex = new RegExp(BUDGET_BLOCK_REGEX.source, BUDGET_BLOCK_REGEX.flags);
  const blocks = [...state.doc.toString().matchAll(regex)];
  const reused = oldSet && changes ? reuseWidgets(blocks, oldSet, changes) : [];

  blocks.forEach((match, i) => {
    const [full, inner] = match;
    const { categories, rows } = new BudgetCodeParser(inner).parse();

    builder.add(
      match.index,
      match.index + full.length,
      Decoration.replace({
        widget: reused[i] ?? new TableWidget(categories, rows, full),
        block: true,
      })
    );
  });

  return builder.finish();
}

/**
 * Gives each block an old widget with the same text, so that callbacks
 * captured in toDOM() find their widget by `spec.widget === this` in
 * findCurrentPosition(), and no new widget takes over the DOM of an old one.
 */
function reuseWidgets(
  blocks: RegExpExecArray[],
  oldSet: DecorationSet,
  changes: ChangeDesc
): Array<TableWidget | undefined> {
  // Old widgets in document order, each with the post-change start of its
  // block. Association 1 puts text inserted at a block's start before it.
  const old: Array<{ widget: TableWidget; from: number }> = [];
  const iter = oldSet.iter();
  while (iter.value) {
    const w = (iter.value.spec as { widget?: unknown }).widget;
    if (w instanceof TableWidget) {
      old.push({ widget: w, from: changes.mapPos(iter.from, 1) });
    }
    iter.next();
  }

  // First pass: the widget that starts where the block starts now. A deleted
  // block maps to the start of the block after it and comes first, so the
  // later one wins the key.
  const byFrom = new Map(
    old.map((o) => {
      return [o.from, o.widget];
    })
  );
  const used = new Set<TableWidget>();
  const reused = blocks.map((match) => {
    const widget = byFrom.get(match.index);
    if (widget?.src !== match[0]) {
      return undefined;
    }
    used.add(widget);

    return widget;
  });

  // Second pass: a replace moves the start of a block, so a block left takes
  // the first old widget left with the same text.
  return reused.map((widget, i) => {
    if (widget) {
      return widget;
    }
    const left = old.find((o) => {
      return !used.has(o.widget) && o.widget.src === blocks[i][0];
    });
    if (left) {
      used.add(left.widget);
    }

    return left?.widget;
  });
}

registerTableField(tableField);

export const tableExtension = [tableField];
