// Drives the Budget Planner plugin in the running Obsidian app through the Obsidian CLI.
// Mouse and keys go through the Chrome DevTools Protocol, so the page gets trusted events.
// Usage: node drive.js <command> [args]; the commands are at the end of this file.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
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
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILL = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(SKILL, '..', '..', '..');
const FIXTURES = join(SKILL, 'vault');
// One vault per checkout and temp folder: Obsidian finds a vault by its folder name, so two
// paths must not share a name.
const TMP = realpathSync(tmpdir());
const CHECKOUT = createHash('sha256').update(`${TMP}\0${REPO}`).digest('hex').slice(0, 8);
const VAULT = join(TMP, `budget-planner-test-${CHECKOUT}`);
// The notes as `mark` saw them: `diff` compares with them, so it shows one case only.
const MARK = `${VAULT}-mark`;
const PLUGIN_ID = 'budget-planner';

const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

// With `vault=`, a call goes to the test vault or fails with "Vault not found."; it never goes
// to a vault of the user. Without it (`inVault` false), the CLI takes the vault active last.
const cli = (args, inVault = true) => {
  // The client ignores SIGTERM: a call that hangs, as in a native drag, needs SIGKILL.
  // `stdio` keeps the CLI's stderr out of the terminal: the error below carries it.
  const options = {
    cwd: '/',
    encoding: 'utf8',
    timeout: 10_000,
    killSignal: 'SIGKILL',
    stdio: 'pipe',
  };
  const vault = inVault ? [`vault=${basename(VAULT)}`] : [];
  let out;
  try {
    out = execFileSync('obsidian', [...vault, ...args], options).trim();
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error(
        'No `obsidian` command on PATH: in Obsidian, Settings → General → Command line interface, register it.',
        { cause: error }
      );
    }
    // The CLI writes some failures to stderr, as "The CLI is unable to find Obsidian".
    if (error.stderr?.trim()) {
      throw new Error(`obsidian ${args[0]}: ${error.stderr.trim()}`, { cause: error });
    }
    throw error;
  }
  if (/^(Error:|Vault not found|Command line interface is not enabled)/.test(out)) {
    throw new Error(`obsidian ${args[0]}: ${out}`);
  }
  return out;
};

// Each eval checks first that it runs in the test vault, never in a vault of the user.
const evaluate = (expression) => {
  const guard = `if (app.vault.adapter.basePath !== ${JSON.stringify(VAULT)}) throw new Error('not the test vault: ' + app.vault.adapter.basePath);`;
  const out = cli(['eval', `code=(() => { ${guard} return (${expression}); })()`]);
  // The CLI puts the console lines of the eval before its result or its error.
  const at = out.search(/^(=>|Error:)/m);
  const result = at < 0 ? out : out.slice(at);
  if (result.startsWith('Error:')) throw new Error(`obsidian eval: ${result}`);
  return result.replace(/^=> ?/, '');
};

const cdp = (method, params) =>
  cli(['dev:cdp', `method=${method}`, `params=${JSON.stringify(params)}`]);

// A message to the main process of Obsidian about the test vault: `vault-open` opens its window,
// or brings it forward when it is open; `vault-remove` takes it off the vault list. Without
// `inVault`, the message goes through another open vault window, with no guard: it only names
// the test vault.
const ipc = (channel, inVault = true) =>
  cli(
    [
      'eval',
      `code=window.electron.ipcRenderer.sendSync('${channel}', ${JSON.stringify(VAULT)}, false)`,
    ],
    inVault
  );

const registered = () => cli(['vaults', 'verbose'], false).includes(VAULT);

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
    if (now === last) {
      const [x, y, ...hit] = now.split(' ');
      if (hit.join(' ') !== 'hit') {
        throw new Error(`${selector} #${index ?? 0} is covered at ${x},${y} by ${hit.join(' ')}`);
      }
      return [Number(x), Number(y)];
    }
    last = now;
  }
  throw new Error(`${selector} #${index ?? 0} still moves after 1.5 s: ${last}`);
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
  // Scroll the point between the source and the target to the middle, so that both are in view.
  evaluate(`(() => {
    const a = ${find(from, fromIndex)}.getBoundingClientRect();
    const b = ${find(to, toIndex)}.getBoundingClientRect();
    const scroller = document.querySelector('.workspace-leaf.mod-active .cm-scroller');
    const box = scroller.getBoundingClientRect();
    scroller.scrollTop += (a.top + a.bottom + b.top + b.bottom) / 4 - (box.top + box.height / 2);
    return true;
  })()`);
  const [x1, y1] = center(from, fromIndex, false);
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
  ArrowDown: { code: 'ArrowDown', windowsVirtualKeyCode: 40 },
};
const MODIFIERS = { Mod: 4, Shift: 8 };

// Cmd+A and text in the editor of the note would replace the note, and a space on a checkbox
// checks it: they go to the text field of a table cell only.
const assertInField = () => {
  const focus = evaluate(
    "(document.activeElement?.closest('.table-container') ? 'field ' : '') + document.activeElement?.tagName + '.' + document.activeElement?.className"
  );
  if (!focus.startsWith('field INPUT.input')) {
    throw new Error(`the focus is in ${focus}, not in a table field: no keys sent`);
  }
};

// `Enter`, `Escape`, `ArrowDown`, a lowercase letter, `Mod+a`, `Mod+Shift+z`. Mod is Cmd: the skill runs on
// macOS. A letter with no modifier is text, so it goes to a table field only, as `type` does.
const key = (combo) => {
  const parts = combo.split('+');
  const name = parts.pop();
  if (!NAMED_KEYS[name] && !/^[a-z]$/.test(name)) throw new Error(`unknown key: ${name}`);
  if (parts.some((m) => !MODIFIERS[m])) throw new Error(`unknown modifier in ${combo}`);
  const modifiers = parts.reduce((sum, m) => sum + MODIFIERS[m], 0);
  if (combo === 'Mod+a' || (!NAMED_KEYS[name] && !modifiers)) assertInField();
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

// A window behind another app does not paint, and its screenshot is old.
const focus = () => {
  execFileSync('open', ['-a', 'Obsidian']);
  ipc('vault-open');
  sleep(500);
};

const waitFor = (check, what, ms = 20_000) => {
  let last;
  for (const end = Date.now() + ms; Date.now() < end; sleep(500)) {
    try {
      if (check()) return;
      last = undefined;
    } catch (error) {
      // The window loads or reloads: ask again.
      last = error;
    }
  }
  throw new Error(`timed out waiting for ${what}${last ? `: ${last.message}` : ''}`);
};

const ensureObsidian = () => {
  execFileSync('open', ['-a', 'Obsidian']);
  try {
    waitFor(() => cli(['version'], false), 'the Obsidian CLI', 30_000);
  } catch (error) {
    throw new Error(
      `${error.message}\nThe Obsidian CLI does not answer. Check three things: Settings → General → Command line ` +
        'interface is on; a vault window is open in Obsidian (the test vault opens from it); ' +
        '~/.obsidian-cli.sock exists (if not, quit Obsidian and open it again).',
      { cause: error }
    );
  }
};

const close = () => {
  if (!registered()) return;
  try {
    evaluate('(setTimeout(() => window.close(), 100), true)');
  } catch {
    // The window of the test vault is not open.
  }
  // `vault-remove` refuses while the window is open: ask until the window is gone. Until then,
  // `open` must not delete the folder under the window.
  waitFor(
    () => ipc('vault-remove', false).endsWith('true'),
    'Obsidian to close the test vault and take it off the vault list (it needs another vault window open)',
    15_000
  );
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

  const opened = ipc('vault-open', false);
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
      // diff(1) exits 1 for a difference, 2 for a failure, as a missing note.
      if (error.status !== 1) throw error;
      process.stdout.write(error.stdout);
    }
  }
};

// Obsidian puts a relative path in the vault, and the next `open` deletes the vault.
const shot = (file, selector, index) => {
  if (!isAbsolute(file)) throw new Error(`give an absolute path, as in the scratchpad: ${file}`);
  focus();
  if (selector) center(selector, index);
  console.info(cli(['dev:screenshot', `path=${file}`]));
};

// One call gives the errors since the call before: each group sees only its own.
const errors = () => {
  console.info(cli(['dev:errors']));
  cli(['dev:errors', 'clear']);
};

const [command, ...args] = process.argv.slice(2);
const commands = {
  open, // build, write a new test vault, open it in Obsidian with the plugin on
  close, // close the test vault window and take it off Obsidian's vault list
  note: () => console.info(cli(['open', `path=${args[0]}`])), // note: open Trip.md
  click: () => click(args[0], args[1]), // click <selector> [index]
  rclick: () => click(args[0], args[1], 'right'), // rclick <selector> [index]
  drag: () => drag(args[0], args[1], args[2], args[3]), // drag <selector> <index> <selector> <index>
  type: () => type(args[0], Number(args[1] ?? 0)), // type <text> [ms between keys]
  paste: () => (assertInField(), cdp('Input.insertText', { text: args[0] })), // paste <text>: in one input
  key: () => key(args[0]), // key <Enter|Escape|ArrowDown|letter|Mod+a|Mod+z|Mod+Shift+z>
  eval: () => console.info(evaluate(args[0])), // eval <expression>, in the test vault only
  shot: () => shot(args[0], args[1], args[2]), // shot <file.png> [selector] [index]: scroll to it
  errors, // the JavaScript errors of the window since the last `errors`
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
