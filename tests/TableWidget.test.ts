import { describe, test, expect, vi, beforeEach, afterEach, onTestFinished } from 'vitest';
import { EditorState, RangeSetBuilder, Transaction, type TransactionSpec } from '@codemirror/state';
import type { StateField } from '@codemirror/state';
import { Decoration, EditorView } from '@codemirror/view';
import type { DecorationSet } from '@codemirror/view';
import { get, writable } from 'svelte/store';

// editorInfoField must be a real StateField (not a plain Symbol): the new
// toDOM() tests build a genuine EditorState via CodeMirror's own state.field()
// resolution, so a regression that drops the `false` default-arg from
// `view.state.field(editorInfoField, false)` in TableWidget.ts makes CM6
// itself throw — a plain Symbol stand-in couldn't reproduce that.
vi.mock('obsidian', async () => {
  const { StateField } = await import('@codemirror/state');
  return {
    Menu: class {},
    getIcon: (): null => null,
    Component: class {
      load(): void {}
      unload(): void {}
    },
    editorInfoField: StateField.define({
      create: (): unknown => null,
      update: (value: unknown): unknown => value,
    }),
  };
});

vi.mock('svelte', () => ({
  mount: vi.fn(() => ({})),
  unmount: vi.fn(async () => {}),
}));

import { mount, unmount } from 'svelte';
import { Component, editorInfoField } from 'obsidian';
import type { MarkdownFileInfo } from 'obsidian';
import { TableWidget } from '@/codeblocks/TableWidget';
import { tableExtension } from '@/codeblocks/tableExtension';
import { BudgetCodeParser } from '@/codeblocks/BudgetCodeParser';
import * as constants from '@/codeblocks/constants';
import { createStoreActions } from '@/codeblocks/ui/componets/Table/actions';
import type { TableCategories, TableRows, TableStateStore, TableStore } from '@/codeblocks/models';

// Captured before any spy replaces it — tableExtension registers on import.
const realTableField = constants.getTableField() as StateField<DecorationSet>;
const mockField = Symbol('mockField') as unknown as StateField<DecorationSet>;

type Ranges = Array<[TableWidget, number, number]>;

function decoSetOf(ranges: Ranges): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  for (const [widget, from, to] of ranges) {
    builder.add(from, to, Decoration.replace({ widget, block: true }));
  }
  return builder.finish();
}

/* eslint-disable @typescript-eslint/no-explicit-any */
const setPrivate = (widget: TableWidget, field: string, value: unknown): void => {
  (widget as any)[field] = value;
};
const getPrivate = (widget: TableWidget, field: string): unknown => (widget as any)[field];
const findCurrentPosition = (
  widget: TableWidget,
  view: EditorView
): { from: number; to: number } | null => (widget as any).findCurrentPosition(view);
const dispatchChanges = (widget: TableWidget, categories: TableCategories, rows: TableRows): void =>
  (widget as any).dispatchChanges({ categories, rows });
const ensureTrailingNewline = (widget: TableWidget): void =>
  (widget as any).ensureTrailingNewline();
/** As CodeMirror calls it: with the DOM of the current mount. */
const destroy = (widget: TableWidget): void => {
  widget.destroy((widget as any).container);
};
/* eslint-enable @typescript-eslint/no-explicit-any */

function mockView(
  decoSet: DecorationSet,
  opts: { posAtDOM?: number | (() => number); docLength?: number } = {}
): { view: EditorView; dispatchMock: ReturnType<typeof vi.fn> } {
  const dispatchMock = vi.fn();
  const view = {
    state: {
      doc: { length: opts.docLength ?? 50 },
      field: (f: unknown) => {
        if (f === mockField) return decoSet;
        throw new Error('Unknown field');
      },
    },
    posAtDOM:
      typeof opts.posAtDOM === 'function'
        ? vi.fn().mockImplementation(opts.posAtDOM)
        : vi.fn().mockReturnValue(opts.posAtDOM ?? 0),
    dispatch: dispatchMock,
  } as unknown as EditorView;

  return { view, dispatchMock };
}

/** Wires a widget with a mock view whose decoration set contains it. */
function setupWidget(
  widget: TableWidget,
  opts: {
    range?: [number, number];
    before?: Ranges;
    connected?: boolean;
    dirty?: boolean;
    docLength?: number;
    posAtDOM?: number;
  } = {}
): { dispatchMock: ReturnType<typeof vi.fn> } {
  const [from, to] = opts.range ?? [0, 100];
  const { view, dispatchMock } = mockView(decoSetOf([...(opts.before ?? []), [widget, from, to]]), {
    posAtDOM: opts.posAtDOM,
    docLength: opts.docLength,
  });

  setPrivate(widget, 'view', view);
  setPrivate(widget, 'container', { isConnected: opts.connected ?? false });
  setPrivate(widget, 'tableStore', writable({ categories: widget.categories, rows: widget.rows }));
  setPrivate(widget, 'component', {});
  setPrivate(widget, 'dirty', opts.dirty ?? false);
  setPrivate(widget, 'isDestroyed', false);

  return { dispatchMock };
}

const emptyWidget = (): TableWidget => new TableWidget(new Map(), new Map());

const CATEGORIES: TableCategories = new Map([['cat1', 'Food']]);
const rowsWith = (name: string, amount: number): TableRows =>
  new Map([['cat1', [{ id: 'r1', checked: false, name, amount, comment: '' }]]]);
const ROWS = rowsWith('Groceries', 50);

describe('TableWidget', () => {
  let getTableFieldSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    getTableFieldSpy = vi.spyOn(constants, 'getTableField').mockReturnValue(mockField);
    vi.mocked(unmount).mockReset();
    vi.mocked(unmount).mockImplementation(async () => {});
  });

  afterEach(() => {
    getTableFieldSpy.mockRestore();
  });

  describe('findCurrentPosition', () => {
    test('resolves by range even when the decoration holds a different instance', () => {
      const live = emptyWidget();
      const stale = emptyWidget();

      const { view } = mockView(decoSetOf([[stale, 0, 50]]), { posAtDOM: 25 });
      setPrivate(live, 'container', { isConnected: true });

      expect(findCurrentPosition(live, view)).toEqual({ from: 0, to: 50 });
    });

    test('falls back to identity when posAtDOM lands before every range', () => {
      const widget = emptyWidget();
      const { view } = mockView(
        decoSetOf([
          [emptyWidget(), 10, 50],
          [widget, 60, 100],
        ]),
        { posAtDOM: 5 }
      );
      setPrivate(widget, 'container', { isConnected: true });

      expect(findCurrentPosition(widget, view)).toEqual({ from: 60, to: 100 });
    });

    test('falls back to identity when posAtDOM throws', () => {
      const widget = emptyWidget();
      const { view } = mockView(decoSetOf([[widget, 0, 50]]), {
        posAtDOM: () => {
          throw new Error('DOM node not in editor');
        },
      });
      setPrivate(widget, 'container', { isConnected: true });

      expect(findCurrentPosition(widget, view)).toEqual({ from: 0, to: 50 });
    });

    test('matches by identity when the container is null', () => {
      const widget = emptyWidget();
      const { view } = mockView(decoSetOf([[widget, 0, 50]]));
      setPrivate(widget, 'container', null);

      expect(findCurrentPosition(widget, view)).toEqual({ from: 0, to: 50 });
    });

    test('picks its own range out of several decorations', () => {
      const widget = emptyWidget();
      const { view } = mockView(
        decoSetOf([
          [emptyWidget(), 0, 50],
          [widget, 100, 200],
        ])
      );
      setPrivate(widget, 'container', { isConnected: false });

      expect(findCurrentPosition(widget, view)).toEqual({ from: 100, to: 200 });
    });

    test('returns null when only a different widget is present', () => {
      const widget = emptyWidget();
      const { view } = mockView(decoSetOf([[emptyWidget(), 0, 50]]));
      setPrivate(widget, 'container', { isConnected: false });

      expect(findCurrentPosition(widget, view)).toBeNull();
    });

    test('returns null when getTableField returns undefined', () => {
      getTableFieldSpy.mockReturnValue(undefined);
      const widget = emptyWidget();
      // A view that answers any field with the widget's set: only the guard gives null.
      const view = {
        state: { field: () => decoSetOf([[widget, 0, 50]]) },
      } as unknown as EditorView;
      setPrivate(widget, 'container', { isConnected: false });

      expect(findCurrentPosition(widget, view)).toBeNull();
    });

    test('returns null when state.field throws', () => {
      const widget = emptyWidget();
      const { view } = mockView(decoSetOf([[widget, 0, 50]]));
      setPrivate(widget, 'container', { isConnected: false });
      // The mock view only answers to mockField; unregister it to force a throw.
      getTableFieldSpy.mockReturnValue(Symbol('other') as unknown as StateField<DecorationSet>);

      expect(findCurrentPosition(widget, view)).toBeNull();
    });
  });

  describe('dispatchChanges during navigation', () => {
    test('blur-triggered write succeeds after DOM detachment, before destroy', () => {
      const widget = new TableWidget(CATEGORIES, ROWS);
      const { dispatchMock } = setupWidget(widget);

      dispatchChanges(widget, CATEGORIES, ROWS);

      expect(dispatchMock).toHaveBeenCalledOnce();
      const { changes } = dispatchMock.mock.calls[0][0];
      expect(changes).toMatchObject({ from: 0, to: 100 });
      expect(changes.insert).toContain('Food');
      expect(changes.insert).toContain('Groceries');
    });

    test('blur-triggered write during unmount succeeds', () => {
      const widget = new TableWidget(CATEGORIES, ROWS);
      const { dispatchMock } = setupWidget(widget);
      const updated = rowsWith('Updated', 99);

      vi.mocked(unmount).mockImplementation(async () => {
        dispatchChanges(widget, CATEGORIES, updated);
      });

      destroy(widget);

      expect(dispatchMock).toHaveBeenCalledOnce();
      expect(dispatchMock.mock.calls[0][0].changes.insert).toContain('Updated');
    });

    test('is a no-op once destroy() has cleared the view', () => {
      const widget = new TableWidget(CATEGORIES, ROWS);
      const { dispatchMock } = setupWidget(widget);

      destroy(widget);
      dispatchChanges(widget, CATEGORIES, ROWS);

      expect(dispatchMock).not.toHaveBeenCalled();
    });

    test('dirty flush and blur write both land during destroy', () => {
      const widget = new TableWidget(CATEGORIES, ROWS);
      const { dispatchMock } = setupWidget(widget, { dirty: true });

      const callOrder: string[] = [];
      dispatchMock.mockImplementation(() => callOrder.push('dispatch'));
      vi.mocked(unmount).mockImplementation(async () => {
        callOrder.push('unmount-start');
        dispatchChanges(widget, CATEGORIES, ROWS);
        callOrder.push('unmount-end');
      });

      destroy(widget);

      expect(callOrder).toEqual(['dispatch', 'unmount-start', 'dispatch', 'unmount-end']);
    });

    test('swallows a dispatch failure instead of propagating it', () => {
      const widget = new TableWidget(CATEGORIES, ROWS);
      const { dispatchMock } = setupWidget(widget);
      dispatchMock.mockImplementation(() => {
        throw new Error('view has been destroyed');
      });

      expect(() => dispatchChanges(widget, CATEGORIES, ROWS)).not.toThrow();
    });

    test('records the written text as the new src', () => {
      const widget = new TableWidget(CATEGORIES, ROWS, 'stale');
      const { dispatchMock } = setupWidget(widget);

      dispatchChanges(widget, CATEGORIES, ROWS);

      expect(widget.src).toBe(dispatchMock.mock.calls[0][0].changes.insert);
    });
  });

  describe('toDOM', () => {
    // toDOM() calls the real `createDiv()`/`window.setTimeout()` globals that
    // Obsidian's Electron shell normally provides. Stub them minimally and
    // freeze the deferred ensureTrailingNewline() timer instead of letting it
    // fire against a fake view.
    beforeEach(() => {
      vi.stubGlobal('createDiv', () => ({}));
      vi.stubGlobal('window', globalThis);
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    });

    type Info = { app: unknown; file: { path: string } | null } | null;

    const buildInfoState = (info: Info): EditorState =>
      EditorState.create({
        doc: 'x',
        extensions: info ? [editorInfoField.init(() => info as unknown as MarkdownFileInfo)] : [],
      });

    const lastMountProps = (): { markdown: unknown } => {
      const call = vi.mocked(mount).mock.calls.at(-1);
      return call?.[1]?.props as { markdown: unknown };
    };

    test('field present: passes the editor info itself and a loaded Component', () => {
      const loadSpy = vi.spyOn(Component.prototype, 'load').mockClear();
      // Identity, not a copy: app and file are read off this per render, so a
      // rename cannot leave the widget resolving links against a stale path.
      const info = { app: {}, file: { path: 'notes/Trip.md' } };
      const view = { state: buildInfoState(info) } as unknown as EditorView;

      emptyWidget().toDOM(view);

      const { markdown } = lastMountProps() as {
        markdown: { info: unknown; component: unknown };
      };
      expect(markdown.info).toBe(info);
      expect(markdown.component).toBeInstanceOf(Component);
      expect(loadSpy).toHaveBeenCalledOnce();
    });

    test('field absent: markdown prop is null and no Component is built', () => {
      const loadSpy = vi.spyOn(Component.prototype, 'load').mockClear();
      const view = { state: buildInfoState(null) } as unknown as EditorView;

      expect(() => emptyWidget().toDOM(view)).not.toThrow();

      expect(lastMountProps().markdown).toBeNull();
      expect(loadSpy).not.toHaveBeenCalled();
    });

    test('destroy() unloads the Component created by a real toDOM()', () => {
      const unloadSpy = vi.spyOn(Component.prototype, 'unload').mockClear();
      const view = {
        state: buildInfoState({ app: {}, file: { path: 'a.md' } }),
      } as unknown as EditorView;
      const widget = emptyWidget();
      widget.toDOM(view);

      destroy(widget);

      expect(unloadSpy).toHaveBeenCalledOnce();
    });

    test('a second toDOM() unloads the Component the first one left behind', () => {
      // tableExtension reuses widget instances, so one instance can be mounted
      // more than once. Overwriting mdComponent would strand the old one.
      const unloadSpy = vi.spyOn(Component.prototype, 'unload').mockClear();
      const view = {
        state: buildInfoState({ app: {}, file: { path: 'a.md' } }),
      } as unknown as EditorView;
      const widget = emptyWidget();

      widget.toDOM(view);
      widget.toDOM(view);

      expect(unloadSpy).toHaveBeenCalledOnce();
    });

    test('a second toDOM() unmounts the first mount and keeps its store values', () => {
      const view = { state: buildInfoState(null) } as unknown as EditorView;
      const widget = new TableWidget(CATEGORIES, ROWS);
      widget.toDOM(view);
      const first = vi.mocked(mount).mock.results.at(-1)?.value;
      const pending = rowsWith('Pending', 1);
      (getPrivate(widget, 'tableStore') as TableStore).update((state) => {
        return { ...state, rows: pending };
      });

      widget.toDOM(view);

      expect(vi.mocked(unmount).mock.calls).toHaveLength(1);
      expect(vi.mocked(unmount).mock.calls[0][0]).toBe(first);
      expect(get(getPrivate(widget, 'tableStore') as TableStore).rows).toBe(pending);
    });

    test('toDOM() after destroy() keeps the store values', () => {
      // CodeMirror drops a block outside the viewport and draws it again later.
      const view = { state: buildInfoState(null) } as unknown as EditorView;
      const widget = new TableWidget(CATEGORIES, ROWS);
      widget.toDOM(view);
      const pending = rowsWith('Pending', 1);
      (getPrivate(widget, 'tableStore') as TableStore).update((state) => {
        return { ...state, rows: pending };
      });

      destroy(widget);
      widget.toDOM(view);

      expect(get(getPrivate(widget, 'tableStore') as TableStore).rows).toBe(pending);
    });

    test('a change from the table of an earlier mount still reaches the note', () => {
      // As a context menu that stays open while CodeMirror draws the block again.
      const widget = new TableWidget(CATEGORIES, ROWS);
      const { dispatchMock } = setupWidget(widget);
      const view = getPrivate(widget, 'view') as EditorView;
      vi.spyOn(view.state, 'field').mockImplementation(((f: unknown) => {
        return f === mockField ? decoSetOf([[widget, 0, 100]]) : undefined;
      }) as typeof view.state.field);
      widget.toDOM(view);
      const old = vi.mocked(mount).mock.calls.at(-1)?.[1]?.props as {
        tableStore: TableStore;
        onTableChange: () => void;
        markDirty: () => void;
      };

      widget.toDOM(view);
      old.markDirty();
      old.tableStore.update((state) => {
        return { ...state, rows: rowsWith('Late', 1) };
      });
      old.onTableChange();

      expect(dispatchMock.mock.calls.at(-1)?.[0].changes.insert).toContain('Late');
    });

    test('toDOM() writes the store values that a failed write left out of the note', () => {
      const widget = new TableWidget(CATEGORIES, ROWS);
      const dispatchMock = vi.fn();
      const view = {
        state: {
          doc: { length: 200 },
          field: (f: unknown) => {
            return f === mockField ? decoSetOf([[widget, 0, 100]]) : undefined;
          },
        },
        dispatch: dispatchMock,
      } as unknown as EditorView;
      widget.toDOM(view);
      vi.runAllTimers();
      (getPrivate(widget, 'tableStore') as TableStore).update((state) => {
        return { ...state, rows: rowsWith('Pending', 1) };
      });
      setPrivate(widget, 'dirty', true);

      widget.toDOM(view);
      // Not inside toDOM(): CodeMirror calls it during an update, where a dispatch throws.
      expect(dispatchMock).not.toHaveBeenCalled();
      vi.runAllTimers();

      expect(dispatchMock).toHaveBeenCalledOnce();
      expect(dispatchMock.mock.calls[0][0].changes.insert).toContain('Pending');
      expect(getPrivate(widget, 'dirty')).toBe(false);
    });

    test('destroy() with the DOM of an earlier mount leaves the current one', () => {
      // CodeMirror draws a block again and then destroys its old DOM.
      const view = { state: buildInfoState(null) } as unknown as EditorView;
      const widget = emptyWidget();
      const firstDom = widget.toDOM(view);
      widget.toDOM(view);
      vi.mocked(unmount).mockClear();

      widget.destroy(firstDom);

      expect(unmount).not.toHaveBeenCalled();
      expect(getPrivate(widget, 'view')).toBe(view);
    });

    test('toDOM() clears isDestroyed so a remounted widget is live again', () => {
      const view = {
        state: buildInfoState({ app: {}, file: { path: 'a.md' } }),
      } as unknown as EditorView;
      const widget = emptyWidget();

      widget.toDOM(view);
      destroy(widget);
      widget.toDOM(view);

      expect((widget as unknown as { isDestroyed: boolean }).isDestroyed).toBe(false);
    });
  });

  describe('destroy', () => {
    test('flushes pending store state when dirty', () => {
      const widget = new TableWidget(CATEGORIES, ROWS);
      const { dispatchMock } = setupWidget(widget, { dirty: true });

      destroy(widget);

      expect(dispatchMock).toHaveBeenCalledOnce();
      const { changes } = dispatchMock.mock.calls[0][0];
      expect(changes).toMatchObject({ from: 0, to: 100 });
      expect(changes.insert).toContain('Groceries');
    });

    test('does not flush when not dirty', () => {
      const widget = emptyWidget();
      const { dispatchMock } = setupWidget(widget, { dirty: false });

      destroy(widget);

      expect(dispatchMock).not.toHaveBeenCalled();
    });

    test('unmounts even when the flush throws', () => {
      const widget = new TableWidget(CATEGORIES, ROWS);
      const { dispatchMock } = setupWidget(widget, { dirty: true });
      dispatchMock.mockImplementation(() => {
        throw new Error('CodeMirror already torn down');
      });

      expect(() => destroy(widget)).not.toThrow();
      expect(unmount).toHaveBeenCalled();
    });

    test('does not flush when tableStore is missing', () => {
      const widget = emptyWidget();
      const { dispatchMock } = setupWidget(widget, { dirty: true });
      setPrivate(widget, 'tableStore', null);

      destroy(widget);

      expect(dispatchMock).not.toHaveBeenCalled();
    });

    test('clears internal state', () => {
      const widget = emptyWidget();
      setupWidget(widget);

      destroy(widget);

      expect(getPrivate(widget, 'isDestroyed')).toBe(true);
      expect(getPrivate(widget, 'container')).toBeNull();
      expect(getPrivate(widget, 'view')).toBeUndefined();
      expect(getPrivate(widget, 'component')).toBeNull();
    });
  });

  describe('ensureTrailingNewline', () => {
    test('inserts a newline at the end of the doc, outside history', () => {
      const widget = emptyWidget();
      const { dispatchMock } = setupWidget(widget, { range: [0, 50], docLength: 50 });

      ensureTrailingNewline(widget);

      expect(dispatchMock).toHaveBeenCalledOnce();
      const call = dispatchMock.mock.calls[0][0];
      expect(call.changes).toEqual({ from: 50, insert: '\n' });
      expect(call.annotations.type).toBe(Transaction.addToHistory);
      expect(call.annotations.value).toBe(false);
    });

    test('does nothing when the block is not the last thing in the doc', () => {
      const widget = emptyWidget();
      const { dispatchMock } = setupWidget(widget, { range: [0, 50], docLength: 200 });

      ensureTrailingNewline(widget);

      expect(dispatchMock).not.toHaveBeenCalled();
    });

    test('does nothing when isDestroyed is true', () => {
      const widget = emptyWidget();
      const { dispatchMock } = setupWidget(widget, { range: [0, 50], docLength: 50 });
      setPrivate(widget, 'isDestroyed', true);

      ensureTrailingNewline(widget);

      expect(dispatchMock).not.toHaveBeenCalled();
    });
  });

  describe('eq', () => {
    test('two widgets with the same text are not equal, so no widget takes the DOM of another', () => {
      expect(
        new TableWidget(CATEGORIES, ROWS, 'a').eq(new TableWidget(CATEGORIES, ROWS, 'a'))
      ).toBe(false);
    });
  });
});

describe('tableExtension widget reuse', () => {
  const BLOCK = '```budget\nFood:\n\t[ ] | Groceries | 50\n```';

  const widgetsOf = (set: DecorationSet): TableWidget[] => {
    const found: TableWidget[] = [];
    const iter = set.iter();
    while (iter.value) {
      found.push(iter.value.spec.widget as TableWidget);
      iter.next();
    }
    return found;
  };

  const buildState = (doc: string): EditorState =>
    EditorState.create({ doc, extensions: tableExtension });

  type MountProps = {
    tableStore: TableStore;
    tableStateStore: TableStateStore;
    onTableChange: () => void;
    markDirty: () => void;
  };

  /** A view that applies each dispatch to a real state. */
  const liveView = (doc: string): { view: EditorView; text: () => string } => {
    let state = buildState(doc);
    const view = {
      get state(): EditorState {
        return state;
      },
      dispatch: (spec: TransactionSpec): void => {
        state = state.update(spec).state;
      },
    } as unknown as EditorView;

    return {
      view,
      text: (): string => {
        return state.doc.toString();
      },
    };
  };

  test('keeps the surviving instance when an identical earlier block is deleted', () => {
    const state = buildState(`${BLOCK}\n\n${BLOCK}`);
    const [, second] = widgetsOf(state.field(realTableField));

    // Delete the first block plus the blank line between the two.
    const next = state.update({ changes: { from: 0, to: BLOCK.length + 2 } }).state;

    expect(widgetsOf(next.field(realTableField))[0]).toBe(second);
  });

  test('creates a new instance when the block text changes', () => {
    const state = buildState(BLOCK);
    const [before] = widgetsOf(state.field(realTableField));

    const next = state.update({
      changes: { from: 0, to: state.doc.length, insert: BLOCK.replace('50', '75') },
    }).state;

    expect(widgetsOf(next.field(realTableField))[0]).not.toBe(before);
  });

  test('takes in an edit inside a block that adds or removes no fence', () => {
    // As a find and replace in the editor: the next table write starts from the widget's data.
    const state = buildState(`${BLOCK}\n`);
    const from = BLOCK.indexOf('Groceries');
    const next = state.update({
      changes: { from, to: from + 'Groceries'.length, insert: 'Grocery' },
    }).state;
    const [widget] = widgetsOf(next.field(realTableField));

    expect(widget.src).toBe(BLOCK.replace('Groceries', 'Grocery'));
    expect([...widget.rows.values()][0][0].name).toBe('Grocery');
  });

  test('keeps the instance through an insert at the block start', () => {
    // As a property that Obsidian adds to a note that starts with a table.
    const state = buildState(`${BLOCK}\n`);
    const [before] = widgetsOf(state.field(realTableField));

    const next = state.update({ changes: { from: 0, insert: '---\ntags: x\n---\n' } }).state;

    expect(widgetsOf(next.field(realTableField))[0]).toBe(before);
  });

  test('keeps the instance at its block when a copy is pasted above it', () => {
    const state = buildState(`${BLOCK}\n`);
    const [before] = widgetsOf(state.field(realTableField));

    const next = state.update({ changes: { from: 0, insert: `${BLOCK}\n\n` } }).state;
    const [copy, original] = widgetsOf(next.field(realTableField));

    expect(original).toBe(before);
    expect(copy).not.toBe(before);
  });

  test('only maps the decorations for an edit outside every block', () => {
    const state = buildState(`text\n\n${BLOCK}\n`);
    const [before] = widgetsOf(state.field(realTableField));
    const parseSpy = vi.spyOn(BudgetCodeParser.prototype, 'parse');

    const next = state.update({ changes: { from: 0, insert: 'x' } }).state;

    expect(widgetsOf(next.field(realTableField))[0]).toBe(before);
    expect(parseSpy).not.toHaveBeenCalled();
    parseSpy.mockRestore();
  });

  test('shows a table for a block typed key by key', () => {
    let state = buildState('');
    for (const char of BLOCK) {
      state = state.update({ changes: { from: state.doc.length, insert: char } }).state;
    }

    expect(widgetsOf(state.field(realTableField))).toHaveLength(1);
  });

  test('keeps the newline of ensureTrailingNewline out of the block', () => {
    const { view, text } = liveView(BLOCK);
    const [widget] = widgetsOf(view.state.field(realTableField));
    setPrivate(widget, 'view', view);

    ensureTrailingNewline(widget);

    const iter = view.state.field(realTableField).iter();
    expect(text()).toBe(`${BLOCK}\n`);
    expect([iter.from, iter.to]).toEqual([0, BLOCK.length]);
    expect(iter.value?.spec.widget).toBe(widget);
  });

  test('a click on a checkbox keeps a line that is neither a row nor a category', () => {
    vi.stubGlobal('createDiv', () => ({}));
    vi.stubGlobal('window', globalThis);
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    });
    const doc = '```budget\nFood:\n\t[ ] | Milk | 2\nprose line\n\t[ ] | Eggs | 3\n```\n';
    const { view, text } = liveView(doc);
    const [widget] = widgetsOf(view.state.field(realTableField));

    widget.toDOM(view);
    const props = vi.mocked(mount).mock.calls.at(-1)?.[1]?.props as MountProps;
    const actions = createStoreActions(
      props.tableStore,
      props.tableStateStore,
      props.onTableChange,
      props.markDirty
    );
    const [milk] = [...get(props.tableStore).rows.values()][0];
    actions.updateRow({ ...milk, checked: true });

    expect(text()).toBe(doc.replace('[ ] | Milk', '[x] | Milk'));
  });
});
