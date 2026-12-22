import { Component, MarkdownRenderer } from 'obsidian';

import type { MarkdownContext } from '../../../../models';

/** Renders `source` into `el`; the returned cleanup releases the render. */
export function renderMarkdown(el: HTMLElement, source: string, md: MarkdownContext): () => void {
  // Render detached and swap. MarkdownRenderer.render is async; once the cleanup
  // runs, a slow render must not land on top of a newer one. The flag lives in
  // this call, so one cell never drops the render of another.
  let isCurrent = true;
  const staging = document.createElement('div');

  // One child per render, released by the cleanup. Registering on the
  // widget-lifetime component instead piles up a render child per edit,
  // each still holding events bound to DOM already emptied out of the cell.
  const child = md.component.addChild(new Component());

  // render can throw synchronously rather than reject — a side-loaded build
  // on an Obsidian older than the manifest floor has no such method at all.
  const degrade = (): void => {
    if (isCurrent) {
      el.setText(source);
    }
  };

  try {
    void MarkdownRenderer.render(md.info.app, source, staging, md.info.file?.path ?? '', child)
      .then(() => {
        if (!isCurrent) {
          return;
        }
        el.empty();
        el.append(...staging.childNodes);
      })
      .catch(degrade);
  } catch {
    degrade();
  }

  return () => {
    isCurrent = false;
    // eslint-disable-next-line unicorn/prefer-dom-node-remove -- Obsidian's Component API, not a DOM node
    md.component.removeChild(child);
  };
}
