import { describe, expect, test, vi } from 'vitest';

vi.mock('obsidian', () => ({
  Component: class {},
  MarkdownRenderer: { render: vi.fn() },
}));

import { MarkdownRenderer } from 'obsidian';
import type { MarkdownContext } from '../../../../models';
import { renderMarkdown } from './renderMarkdown';

type FakeNode = { childNodes: string[] };

// The suite runs in Node: the staging div only has to carry what render puts in it.
vi.stubGlobal('document', {
  createElement: (): FakeNode => {
    return { childNodes: [] };
  },
});

const render = vi.mocked(MarkdownRenderer.render);
const flush = (): Promise<void> => {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
};

const fakeCell = (): HTMLElement => {
  return { setText: vi.fn(), empty: vi.fn(), append: vi.fn() } as never;
};

const fakeContext = (): MarkdownContext => {
  return {
    info: { app: {}, file: { path: 'note.md' } },
    component: {
      addChild: vi.fn((child: unknown) => {
        return child;
      }),
      removeChild: vi.fn(),
    },
  } as never;
};

/** Each render writes its source into staging and waits until the test resolves it. */
const pendingRenders = (): Map<string, () => void> => {
  const pending = new Map<string, () => void>();
  render.mockImplementation((_app, source, staging) => {
    (staging as unknown as FakeNode).childNodes.push(source);

    return new Promise<void>((resolve) => {
      pending.set(source, resolve);
    });
  });

  return pending;
};

describe('renderMarkdown', () => {
  test('a render that resolves after a newer one does not replace it', async () => {
    const pending = pendingRenders();
    const el = fakeCell();
    const md = fakeContext();

    // The effect runs again: its cleanup first, then the new render.
    renderMarkdown(el, 'old', md)();
    renderMarkdown(el, 'new', md);
    pending.get('new')?.();
    pending.get('old')?.();
    await flush();

    expect(el.append).toHaveBeenCalledOnce();
    expect(el.append).toHaveBeenCalledWith('new');
  });

  test('a newer render and a cleanup in another cell do not drop the render of this one', async () => {
    const pending = pendingRenders();
    const first = fakeCell();
    const second = fakeCell();
    const md = fakeContext();

    renderMarkdown(first, 'a', md);
    renderMarkdown(second, 'b', md)();
    pending.get('a')?.();
    pending.get('b')?.();
    await flush();

    expect(first.append).toHaveBeenCalledWith('a');
    expect(second.append).not.toHaveBeenCalled();
  });

  test.each([
    [
      'rejects',
      (): Promise<void> => {
        return Promise.reject(new Error('render failed'));
      },
    ],
    [
      'throws synchronously',
      (): Promise<void> => {
        throw new TypeError('MarkdownRenderer.render is not a function');
      },
    ],
  ])('sets the plain text when the render %s', async (_name, failingRender) => {
    render.mockImplementation(failingRender);
    const el = fakeCell();

    renderMarkdown(el, '[[Note]]', fakeContext());
    await flush();

    expect(el.setText).toHaveBeenCalledWith('[[Note]]');
  });

  test('a render that fails after its cleanup does not set the plain text', async () => {
    render.mockImplementation(() => {
      return Promise.reject(new Error('render failed'));
    });
    const el = fakeCell();

    renderMarkdown(el, 'old', fakeContext())();
    await flush();

    expect(el.setText).not.toHaveBeenCalled();
  });

  test('each render adds its own child, and its cleanup removes that child', () => {
    pendingRenders();
    const md = fakeContext();

    const cleanups = [renderMarkdown(fakeCell(), 'a', md), renderMarkdown(fakeCell(), 'b', md)];
    const children = vi.mocked(md.component.addChild).mock.results.map((result) => {
      return result.value;
    });
    for (const cleanup of cleanups) {
      cleanup();
    }

    expect(children[0]).not.toBe(children[1]);
    expect(vi.mocked(md.component.removeChild).mock.calls).toEqual([[children[0]], [children[1]]]);
  });
});
