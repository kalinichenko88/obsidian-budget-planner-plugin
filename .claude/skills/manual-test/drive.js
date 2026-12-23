// Drives the Budget Planner plugin in the running Obsidian app through the Obsidian CLI.
// Mouse and keys go through the Chrome DevTools Protocol, so the page gets trusted events.
// Usage: node drive.js <command> [args]; the commands are at the end of this file.
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILL = dirname(fileURLToPath(import.meta.url));
const REPO = join(SKILL, '..', '..', '..');
const FIXTURES = join(SKILL, 'vault');
// One fixed path, so Obsidian keeps one vault entry for every run and every checkout.
const VAULT = join(realpathSync(tmpdir()), 'budget-planner-test-vault');
// The notes as `mark` saw them: `diff` compares with them, so it shows one case only.
const MARK = `${VAULT}-mark`;
const PLUGIN_ID = 'budget-planner';

const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

// The CLI picks the vault from the working directory. `/` is in no vault, so the CLI
// takes the vault that was active last: use it only for the steps outside the test vault.
const cli = (args, cwd = VAULT) => {
  // The client ignores SIGTERM: a call that hangs, as in a native drag, needs SIGKILL.
  const options = { cwd, encoding: 'utf8', timeout: 20_000, killSignal: 'SIGKILL' };
  const out = execFileSync('obsidian', args, options).trim();
  if (out.startsWith('Error') || out.startsWith('The CLI is unable')) {
    throw new Error(`obsidian ${args[0]}: ${out}`);
  }
  return out;
};

// Each eval checks first that it runs in the test vault, never in a vault of the user.
const evaluate = (expression) => {
  const guard = `if (app.vault.adapter.basePath !== ${JSON.stringify(VAULT)}) throw new Error('not the test vault: ' + app.vault.adapter.basePath);`;
  return cli(['eval', `code=(() => { ${guard} return (${expression}); })()`]).replace(/^=> ?/, '');
};

const cdp = (method, params) =>
  cli(['dev:cdp', `method=${method}`, `params=${JSON.stringify(params)}`]);

// The selector is looked up in the active note first, then in the whole window (menus).
const find = (selector, index) => {
  const s = JSON.stringify(selector);
  return `(() => {
    const leaf = document.querySelector('.workspace-leaf.mod-active');
    const inLeaf = leaf ? [...leaf.querySelectorAll(${s})] : [];
    const all = inLeaf.length ? inLeaf : [...document.querySelectorAll(${s})];
    const el = all[${Number(index ?? 0)}];
    if (!el) throw new Error('no match ' + ${Number(index ?? 0)} + ' for ' + ${s} + ': ' + all.length + ' matches');
    return el;
  })()`;
};

// CodeMirror moves its scroll after a scroll of ours, a frame or two later. So measure until
// the point stays, and check that the point hits the element: a click must not land elsewhere.
const center = (selector, index, scroll = true) => {
  if (scroll) evaluate(`(${find(selector, index)}.scrollIntoView({ block: 'center' }), true)`);
  const measure = `(() => {
    const el = ${find(selector, index)};
    const r = el.getBoundingClientRect();
    const x = Math.round(r.x + r.width / 2);
    const y = Math.round(r.y + r.height / 2);
    const hit = document.elementFromPoint(x, y);
    return x + ' ' + y + ' ' + (el.contains(hit) ? 'hit' : (hit?.outerHTML ?? 'nothing').slice(0, 80));
  })()`;
  let last = '';
  for (let i = 0; i < 10; i++) {
    sleep(150);
    const now = evaluate(measure);
    if (now === last) break;
    last = now;
  }
  const [x, y, ...hit] = last.split(' ');
  if (hit.join(' ') !== 'hit') {
    throw new Error(`${selector} #${index ?? 0} is covered at ${x},${y} by ${hit.join(' ')}`);
  }
  return [Number(x), Number(y)];
};

const mouse = (type, x, y, button = 'left', clickCount = 1) =>
  cdp('Input.dispatchMouseEvent', { type, x, y, button, clickCount });

const click = (selector, index, button = 'left') => {
  const [x, y] = center(selector, index);
  mouse('mouseMoved', x, y, 'none', 0);
  mouse('mousePressed', x, y, button);
  mouse('mouseReleased', x, y, button);
};

const drag = (from, fromIndex, to, toIndex) => {
  // A scroll to the target would move the source away from its coordinates.
  const [x1, y1] = center(from, fromIndex);
  const [x2, y2] = center(to, toIndex, false);
  mouse('mouseMoved', x1, y1, 'none', 0);
  mouse('mousePressed', x1, y1);
  for (let i = 1; i <= 10; i++) {
    mouse('mouseMoved', x1 + ((x2 - x1) * i) / 10, y1 + ((y2 - y1) * i) / 10, 'left', 0);
    sleep(30);
  }
  mouse('mouseReleased', x2, y2);
};

const NAMED_KEYS = {
  Enter: { code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' },
  Escape: { code: 'Escape', windowsVirtualKeyCode: 27 },
  Tab: { code: 'Tab', windowsVirtualKeyCode: 9 },
  Backspace: { code: 'Backspace', windowsVirtualKeyCode: 8 },
  Delete: { code: 'Delete', windowsVirtualKeyCode: 46 },
  ArrowUp: { code: 'ArrowUp', windowsVirtualKeyCode: 38 },
  ArrowDown: { code: 'ArrowDown', windowsVirtualKeyCode: 40 },
  ArrowLeft: { code: 'ArrowLeft', windowsVirtualKeyCode: 37 },
  ArrowRight: { code: 'ArrowRight', windowsVirtualKeyCode: 39 },
};
const MODIFIERS = { Alt: 1, Ctrl: 2, Mod: 4, Shift: 8 };

// Cmd+A and text in the editor of the note would replace the note: they go to a table field only.
const assertInField = () => {
  const focus = evaluate(
    "document.activeElement?.tagName + '.' + document.activeElement?.className"
  );
  if (!focus.startsWith('INPUT.')) {
    throw new Error(`the focus is in ${focus}, not in a table field: no keys sent`);
  }
};

// `Enter`, `Escape`, `Mod+a`, `Mod+Shift+z`. Mod is Cmd: the skill runs on macOS.
const key = (combo) => {
  if (combo === 'Mod+a') assertInField();
  const parts = combo.split('+');
  const name = parts.pop();
  const modifiers = parts.reduce((sum, m) => sum + (MODIFIERS[m] ?? 0), 0);
  const base = NAMED_KEYS[name] ?? {
    code: `Key${name.toUpperCase()}`,
    windowsVirtualKeyCode: name.toUpperCase().charCodeAt(0),
    ...(modifiers ? {} : { text: name }),
  };
  // A key with Cmd runs no editing command by itself in a text field: name it.
  const commands = combo === 'Mod+a' ? { commands: ['selectAll'] } : {};
  const { code, windowsVirtualKeyCode, text } = base;
  cdp('Input.dispatchKeyEvent', {
    type: text ? 'keyDown' : 'rawKeyDown',
    key: name,
    modifiers,
    ...base,
    ...commands,
  });
  cdp('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key: name,
    modifiers,
    code,
    windowsVirtualKeyCode,
  });
};

const type = (text, delayMs = 0) => {
  assertInField();
  for (const ch of text) {
    cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: ch, text: ch });
    cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: ch });
    if (delayMs) sleep(delayMs);
  }
};

// A window behind another app does not paint, and its screenshot is old. `open -a` brings
// Obsidian to the front, and Obsidian brings the window of a vault forward when it opens again.
const focus = () => {
  execFileSync('open', ['-a', 'Obsidian']);
  evaluate(`window.electron.ipcRenderer.sendSync('vault-open', ${JSON.stringify(VAULT)}, false)`);
  sleep(500);
};

const waitFor = (check, what, ms = 20_000) => {
  for (const end = Date.now() + ms; Date.now() < end; sleep(500)) {
    try {
      if (check()) return;
    } catch {
      // The window loads or reloads: ask again.
    }
  }
  throw new Error(`timed out waiting for ${what}`);
};

const ensureObsidian = () => {
  try {
    cli(['version'], '/');
    return;
  } catch {
    execFileSync('open', ['-a', 'Obsidian']);
  }
  try {
    waitFor(() => cli(['version'], '/'), 'the Obsidian CLI', 30_000);
  } catch {
    throw new Error(
      'The Obsidian CLI does not answer. Turn on Settings → General → Command line interface. ' +
        'If it is on and ~/.obsidian-cli.sock is missing, quit Obsidian and open it again.'
    );
  }
};

const close = () => {
  try {
    evaluate('(setTimeout(() => window.close(), 100), true)');
    sleep(1500);
  } catch {
    // The test vault is not open.
  }
  try {
    cli(
      [
        'eval',
        `code=window.electron.ipcRenderer.sendSync('vault-remove', ${JSON.stringify(VAULT)})`,
      ],
      '/'
    );
  } catch {
    console.warn(
      'Obsidian has no other vault window open: remove the test vault from its vault list by hand.'
    );
  }
};

const open = () => {
  execFileSync('npm', ['run', 'build'], { cwd: REPO, stdio: 'inherit' });
  ensureObsidian();
  close();
  rmSync(VAULT, { recursive: true, force: true });
  rmSync(MARK, { recursive: true, force: true });
  const plugin = join(VAULT, '.obsidian', 'plugins', PLUGIN_ID);
  mkdirSync(plugin, { recursive: true });
  cpSync(FIXTURES, VAULT, { recursive: true });
  cpSync(join(REPO, 'dist', 'main.js'), join(plugin, 'main.js'));
  cpSync(join(REPO, 'dist', 'manifest.json'), join(plugin, 'manifest.json'));
  writeFileSync(join(VAULT, '.obsidian', 'community-plugins.json'), JSON.stringify([PLUGIN_ID]));
  // On macOS Obsidian shows native menus by default, and a native menu is not in the DOM.
  writeFileSync(join(VAULT, '.obsidian', 'app.json'), JSON.stringify({ nativeMenus: false }));

  const opened = cli(
    [
      'eval',
      `code=window.electron.ipcRenderer.sendSync('vault-open', ${JSON.stringify(VAULT)}, false)`,
    ],
    '/'
  );
  if (!opened.endsWith('true')) throw new Error(`Obsidian did not open the test vault: ${opened}`);
  waitFor(() => evaluate('app.workspace.layoutReady') === 'true', 'the test vault');
  if (evaluate(`!!app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}]`) !== 'true') {
    // A new vault starts in restricted mode. Turning it off reloads the window.
    cli(['plugins:restrict', 'off']);
    sleep(2000);
    waitFor(
      () => evaluate(`!!app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}]`) === 'true',
      'the plugin'
    );
  }
  focus();
  console.info(`Test vault open: ${VAULT}`);
};

// Obsidian saves an edit about two seconds later: wait until the open note is on disk.
const waitSaved = () => {
  const saved = `(() => {
    const file = app.workspace.getActiveFile();
    const editor = app.workspace.activeEditor?.editor;
    if (!file || !editor) return true;
    const disk = require('fs').readFileSync(app.vault.adapter.basePath + '/' + file.path, 'utf8');
    return editor.getValue() === disk;
  })()`;
  waitFor(() => evaluate(saved) === 'true', 'Obsidian to save the open note', 10_000);
};

const mark = () => {
  waitSaved();
  rmSync(MARK, { recursive: true, force: true });
  mkdirSync(MARK);
  for (const name of readdirSync(FIXTURES)) cpSync(join(VAULT, name), join(MARK, name));
};

// Each changed note against the last `mark`, or against its fixture before the first `mark`.
// No output: no note changed.
const diff = (note) => {
  waitSaved();
  const [base, label] = existsSync(MARK) ? [MARK, 'mark'] : [FIXTURES, 'fixture'];
  for (const name of note ? [note] : readdirSync(FIXTURES)) {
    try {
      const labels = ['-L', `${label}/${name}`, '-L', `vault/${name}`];
      execFileSync('diff', ['-u', ...labels, join(base, name), join(VAULT, name)], {
        encoding: 'utf8',
      });
    } catch (error) {
      process.stdout.write(error.stdout || `${name}: ${error.message}\n`);
    }
  }
};

const shot = (file, selector, index) => {
  focus();
  if (selector) evaluate(`(${find(selector, index)}.scrollIntoView({ block: 'center' }), true)`);
  sleep(300);
  console.info(cli(['dev:screenshot', `path=${file}`]));
};

const [command, ...args] = process.argv.slice(2);
const commands = {
  open, // build, write a new test vault, open it in Obsidian with the plugin on
  close, // close the test vault window and take it off Obsidian's vault list
  path: () => console.info(VAULT), // the folder of the test vault
  note: () => console.info(cli(['open', `path=${args[0]}`])), // note: open Trip.md
  click: () => click(args[0], args[1]), // click <selector> [index]
  rclick: () => click(args[0], args[1], 'right'), // rclick <selector> [index]
  drag: () => drag(args[0], args[1], args[2], args[3]), // drag <selector> <index> <selector> <index>
  type: () => type(args[0], Number(args[1] ?? 0)), // type <text> [ms between keys]
  paste: () => (assertInField(), cdp('Input.insertText', { text: args[0] })), // paste <text>: in one input
  key: () => key(args[0]), // key <Enter|Escape|Tab|Mod+a|Mod+z|...>
  eval: () => console.info(evaluate(args[0])), // eval <expression>, in the test vault only
  shot: () => shot(args[0], args[1], args[2]), // shot <file.png> [selector] [index]: scroll to it
  errors: () => console.info(cli(['dev:errors'])), // the JavaScript errors of the window
  mark, // keep the notes as they are now: the next diff shows only what changed after it
  diff: () => diff(args[0]), // diff [note]: each note, or one, against the mark or fixture
  cli: () => console.info(cli(args)), // cli <obsidian command> [key=value...], in the test vault
};

if (!commands[command]) {
  console.error(`Commands: ${Object.keys(commands).join(', ')}`);
  process.exit(2);
}
try {
  commands[command]();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
