#!/usr/bin/env node
// Drives the headless Chrome that `hh launch` started, over the DevTools
// protocol. Called by `hh`, which supplies HH_URL, HH_CDP_PORT and
// HH_EVIDENCE; run it through `hh`, not directly.
//
// Actions are real input: mouse events at the element's centre, key events,
// typed text. Elements are found by role and visible name (aria-label, label
// text or button text) or by CSS id, never by coordinates. Reads never change
// the page.

import fs from 'node:fs';
import path from 'node:path';

const { HH_URL, HH_CDP_PORT, HH_EVIDENCE } = process.env;
if (!HH_URL || !HH_CDP_PORT) fail('run this through hh, which knows the instance');

// ── In-page helpers, inlined into every evaluation ──────────────────────────

const LIB = String.raw`
  const norm = s => (s || '').replace(/\s+/g, ' ').trim();
  function visible(el) {
    if (!el || el.closest('[hidden]')) return false;
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden') return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  function roleOf(el) {
    const r = el.getAttribute('role');
    if (r) return r;
    const t = el.tagName;
    if (t === 'BUTTON') return 'button';
    if (t === 'A' && el.hasAttribute('href')) return 'link';
    if (t === 'SELECT') return 'combobox';
    if (t === 'TEXTAREA') return 'textbox';
    if (t === 'INPUT') return ({ checkbox: 'checkbox', radio: 'radio', submit: 'button', button: 'button' })[el.type] || 'textbox';
    if (/^H[1-6]$/.test(t)) return 'heading';
    return t.toLowerCase();
  }
  function nameOf(el) {
    const aria = el.getAttribute('aria-label');
    if (aria) return norm(aria);
    const by = el.getAttribute('aria-labelledby');
    if (by) return norm(by.split(/\s+/).map(id => (document.getElementById(id) || {}).innerText || '').join(' '));
    if (el.labels && el.labels.length) return norm(Array.from(el.labels).map(l => labelText(l, el)).join(' '));
    return norm(el.innerText || el.textContent);
  }
  // A label's own words. The sheet wraps <span>Who</span><select> in one
  // <label>, so the control (and its option texts) must not count.
  function labelText(label, control) {
    if (!label.contains(control)) return label.innerText;
    return Array.from(label.childNodes)
      .filter(n => n !== control && !(n.nodeType === 1 && (n.contains(control) || n.matches('input, select, textarea, button'))))
      .map(n => (n.nodeType === 1 ? n.innerText : n.textContent))
      .join(' ');
  }
  // Everything a user could act on or read, visible right now.
  function candidates(spec) {
    const pool = spec.css
      ? Array.from(document.querySelectorAll(spec.css))
      : Array.from(document.querySelectorAll('button, a[href], input, select, textarea, [role], h1, h2, h3, label'));
    return pool.filter(visible).filter(el => !spec.role || roleOf(el) === spec.role);
  }
  function locate(spec) {
    let list = candidates(spec);
    if (spec.name !== undefined) {
      const want = norm(spec.name);
      const exact = list.filter(el => nameOf(el) === want);
      list = exact.length ? exact : list.filter(el => nameOf(el).toLowerCase() === want.toLowerCase());
    }
    if (!list.length) {
      const near = candidates({ role: spec.role }).map(el => roleOf(el) + ' "' + nameOf(el).slice(0, 60) + '"');
      return { error: 'no visible match', near: Array.from(new Set(near)).slice(0, 40) };
    }
    if (list.length > 1 && spec.nth === undefined) {
      return { error: list.length + ' visible matches; add --nth N (0-based) or narrow it', near: list.map(el => roleOf(el) + ' "' + nameOf(el).slice(0, 60) + '"') };
    }
    return { el: list[spec.nth || 0] };
  }
  function describe(el) { return roleOf(el) + ' "' + nameOf(el).slice(0, 80) + '"'; }
  // The text a user can see: the banner, the screen on show, and the sheet if open.
  function scopeText(css) {
    if (css) {
      const el = Array.from(document.querySelectorAll(css)).find(visible);
      return el ? el.innerText : null;
    }
    return ['#banner', '.view:not([hidden])', '#sheet:not([hidden])']
      .map(s => document.querySelector(s)).filter(el => el && visible(el))
      .map(el => el.innerText).join('\n');
  }
  // Resolves once the DOM has been quiet for a moment (or after maxMs).
  function settle(quietMs, maxMs) {
    return new Promise(resolve => {
      const start = Date.now();
      let t;
      const done = () => { obs.disconnect(); resolve(true); };
      const obs = new MutationObserver(() => {
        clearTimeout(t);
        if (Date.now() - start > maxMs) return done();
        t = setTimeout(done, quietMs);
      });
      obs.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
      t = setTimeout(done, quietMs);
    });
  }
`;

// ── DevTools connection ─────────────────────────────────────────────────────

async function connect() {
  let targets;
  try {
    targets = await (await fetch(`http://127.0.0.1:${HH_CDP_PORT}/json/list`)).json();
  } catch {
    fail(`Chrome is not answering on port ${HH_CDP_PORT}; run hh doctor`);
  }
  const page = targets.find(t => t.type === 'page');
  if (!page) fail('Chrome has no page open; run hh doctor');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = () => reject(new Error('cannot attach to the page'));
  });
  let seq = 0;
  const pending = new Map();
  const listeners = new Set();
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const { resolve, reject } = pending.get(m.id);
      pending.delete(m.id);
      if (m.error) reject(new Error(m.error.message));
      else resolve(m.result);
    } else if (m.method) {
      listeners.forEach(fn => fn(m));
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const once = (method, ms = 15000) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => { listeners.delete(fn); reject(new Error('timed out waiting for ' + method)); }, ms);
    const fn = m => { if (m.method === method) { clearTimeout(timer); listeners.delete(fn); resolve(m.params); } };
    listeners.add(fn);
  });
  // A phone-sized screen, as the household uses it. Re-applied on every
  // attach because the override belongs to the attaching session.
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });
  await send('Page.enable');
  return { send, once, close: () => ws.close() };
}

async function evaluate(c, body) {
  const r = await c.send('Runtime.evaluate', {
    expression: `(async () => { ${LIB}\n${body} })()`,
    returnByValue: true,
    awaitPromise: true
  });
  if (r.exceptionDetails) {
    const d = r.exceptionDetails;
    throw new Error((d.exception && d.exception.description) || d.text);
  }
  return r.result.value;
}

const settle = c => evaluate(c, 'await new Promise(r => setTimeout(r, 120)); return settle(300, 5000);');

// ── Commands ────────────────────────────────────────────────────────────────

function parse(argv) {
  const opts = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) opts[key] = true;
      else { opts[key] = next; i++; }
    } else opts._.push(a);
  }
  if (opts.nth !== undefined) opts.nth = Number(opts.nth);
  return opts;
}

function spec(opts) {
  const s = {};
  if (opts.name !== undefined) s.name = String(opts.name);
  if (opts.role) s.role = opts.role;
  if (opts.css) s.css = opts.css;
  if (opts.nth !== undefined) s.nth = opts.nth;
  if (s.name === undefined && !s.css) fail('say which element: --name "<visible name>" [--role button] or --css "#id"');
  return s;
}

// Finds the element, scrolls it into view, and returns its centre, refusing
// when something else (a sheet, a banner) would take the click.
async function target(c, s) {
  const r = await evaluate(c, `
    const found = locate(${JSON.stringify(s)});
    if (found.error) return found;
    const el = found.el;
    el.scrollIntoView({ block: 'center', inline: 'center' });
    await new Promise(r => setTimeout(r, 60));
    const b = el.getBoundingClientRect();
    const x = b.left + b.width / 2, y = b.top + b.height / 2;
    const hit = document.elementFromPoint(x, y);
    const ok = hit && (hit === el || el.contains(hit) || (el.labels && Array.from(el.labels).some(l => l.contains(hit))));
    if (!ok) return { error: 'covered by ' + (hit ? describe(hit) : 'nothing'), near: [] };
    return { x, y, what: describe(el) };
  `);
  if (r.error) fail(`${r.error}: ${JSON.stringify(s)}` + (r.near && r.near.length ? '\n  visible: ' + r.near.join('\n  visible: ') : ''));
  return r;
}

async function mouseClick(c, x, y) {
  await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}

const KEYS = {
  Enter: { code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' },
  Escape: { code: 'Escape', windowsVirtualKeyCode: 27 },
  Tab: { code: 'Tab', windowsVirtualKeyCode: 9 },
  Backspace: { code: 'Backspace', windowsVirtualKeyCode: 8 },
  ArrowDown: { code: 'ArrowDown', windowsVirtualKeyCode: 40 },
  ArrowUp: { code: 'ArrowUp', windowsVirtualKeyCode: 38 }
};

async function press(c, key) {
  const k = KEYS[key];
  if (!k) fail('unknown key ' + key + '; one of ' + Object.keys(KEYS).join(', '));
  await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key, ...k });
  await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: k.code, windowsVirtualKeyCode: k.windowsVirtualKeyCode });
}

async function waitReady(c) {
  // The app is usable once a screen is on show and has drawn something.
  await evaluate(c, `
    const until = Date.now() + 10000;
    while (Date.now() < until) {
      const v = document.querySelector('.view:not([hidden])');
      if (document.readyState === 'complete' && v && norm(v.innerText).length > 20) return settle(300, 5000);
      await new Promise(r => setTimeout(r, 100));
    }
    throw new Error('no screen drew within 10 s');
  `);
}

async function where(c) {
  return evaluate(c, `
    const v = document.querySelector('.view:not([hidden])');
    const sheet = document.querySelector('#sheet');
    return {
      url: location.href,
      title: document.title,
      screen: v ? v.id.replace('view-', '') : null,
      sheet: sheet && !sheet.hidden ? norm(document.querySelector('#sheet-title').innerText) : null,
      banner: visible(document.querySelector('#banner')) ? norm(document.querySelector('#banner').innerText) : null
    };
  `);
}

function line(w) {
  return `screen=${w.screen}${w.sheet ? ' sheet="' + w.sheet + '"' : ''} title="${w.title}"` +
    (w.banner ? ` banner="${w.banner}"` : '');
}

// The accessibility tree of what is on screen: roles, names, checked state.
async function ariaSnapshot(c) {
  await c.send('Accessibility.enable');
  const { nodes } = await c.send('Accessibility.getFullAXTree');
  const byId = new Map(nodes.map(n => [n.nodeId, n]));
  const root = nodes.find(n => !n.parentId) || nodes[0];
  const skip = new Set(['generic', 'none', 'InlineTextBox', 'LineBreak', 'RootWebArea', 'ListMarker', 'presentation']);
  const out = [];
  const walk = (n, depth, parentName) => {
    if (!n) return;
    const role = n.role && n.role.value;
    const name = n.name && n.name.value ? String(n.name.value).replace(/\s+/g, ' ').trim() : '';
    let printed = false;
    if (!n.ignored && role && !skip.has(role)) {
      if (role === 'StaticText') {
        if (name && !(parentName || '').includes(name)) { out.push('  '.repeat(depth) + `text "${name}"`); }
      } else {
        const props = (n.properties || [])
          .filter(p => ['checked', 'disabled', 'expanded', 'focused', 'pressed', 'selected'].includes(p.name) && p.value && p.value.value && p.value.value !== 'false')
          .map(p => p.value.value === true || p.value.value === 'true' ? p.name : `${p.name}=${p.value.value}`);
        const value = n.value && n.value.value ? ` value="${n.value.value}"` : '';
        out.push('  '.repeat(depth) + `${role}${name ? ` "${name}"` : ''}${value}${props.length ? ' [' + props.join(', ') + ']' : ''}`);
        printed = true;
      }
    }
    (n.childIds || []).forEach(id => walk(byId.get(id), printed ? depth + 1 : depth, printed ? name : parentName));
  };
  walk(root, 0, '');
  return out.join('\n');
}

function evidencePath(name, ext) {
  if (!HH_EVIDENCE) fail('no evidence directory for this run');
  const file = name.endsWith(ext) ? name : name + ext;
  const p = path.join(HH_EVIDENCE, file);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  return p;
}

function fail(message, code = 2) {
  console.error('hh: ' + message);
  process.exit(code);
}

const commands = {
  // hh goto "/"  |  hh goto "/?as=alex"  |  hh goto "#tasks"
  // A "#..." change keeps the page (and its demo data); anything else reloads it.
  async goto(c, o) {
    const dest = o._[0];
    if (!dest) fail('goto needs a path: "/", "/?as=alex" or "#tasks"');
    let url;
    if (dest.startsWith('#')) {
      const cur = (await where(c)).url;
      url = (cur.startsWith(HH_URL) ? cur.split('#')[0] : HH_URL + '/') + dest;
    } else url = HH_URL + (dest.startsWith('/') ? dest : '/' + dest);
    const loaded = c.once('Page.loadEventFired').catch(() => null);
    const r = await c.send('Page.navigate', { url });
    if (r.errorText) fail('navigation failed: ' + r.errorText);
    if (r.loaderId) await loaded; // a fresh document, not a hash change
    await waitReady(c);
    console.log('at ' + line(await where(c)));
  },

  // hh click --role button --name "Clear all"  |  hh click --css "#needs-clear"
  async click(c, o) {
    const t = await target(c, spec(o));
    await mouseClick(c, t.x, t.y);
    await settle(c);
    console.log('clicked ' + t.what + ' → ' + line(await where(c)));
  },

  // hh fill --role textbox --name "What" "Bin day"   (replaces what is there)
  // hh fill --role textbox --name "Time" "0730a"     (time/date: the keys a user types, see SKILL.md)
  async fill(c, o) {
    const value = o._[0];
    if (value === undefined) fail('fill needs the text to type');
    const s = spec(o);
    const t = await target(c, s);
    const type = await evaluate(c, `return locate(${JSON.stringify(s)}).el.type || '';`);
    const segmented = ['time', 'date', 'datetime-local', 'month', 'week'].includes(type);
    if (segmented) {
      // Chrome's time/date box is a row of segments that ignores pasted text.
      // Focus lands on the first segment; typed keys fill it and move on.
      await evaluate(c, `locate(${JSON.stringify(s)}).el.focus();`);
      for (const ch of value) {
        await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key: ch, text: ch });
        await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: ch });
      }
    } else {
      await mouseClick(c, t.x, t.y);
      await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'a', code: 'KeyA', modifiers: 4, commands: ['selectAll'] });
      await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'a', code: 'KeyA', modifiers: 4 });
      await c.send('Input.insertText', { text: value });
    }
    await settle(c);
    const now = await evaluate(c, `return locate(${JSON.stringify(s)}).el.value;`);
    if (segmented && !now) fail(`typed "${value}" into ${t.what} but it is still empty; time boxes here are 12-hour, e.g. "0730a" or "0530p"`);
    console.log(`filled ${t.what} with "${value}" → value "${now}"`);
  },

  // hh choose --name "Who" "Alex"   (a <select>, picked by typing, as a user can)
  async choose(c, o) {
    const label = o._[0];
    if (label === undefined) fail('choose needs the option text');
    const s = { ...spec(o), role: 'combobox' };
    const prep = await evaluate(c, `
      const found = locate(${JSON.stringify(s)});
      if (found.error) return found;
      const el = found.el;
      const opt = Array.from(el.options).find(op => norm(op.text) === ${JSON.stringify(label)});
      if (!opt) return { error: 'no option "' + ${JSON.stringify(label)} + '"', near: Array.from(el.options).map(op => 'option "' + norm(op.text) + '"') };
      el.scrollIntoView({ block: 'center' });
      el.focus();
      return { what: describe(el), index: opt.index, current: el.selectedIndex };
    `);
    if (prep.error) fail(prep.error + (prep.near ? '\n  ' + prep.near.join('\n  ') : ''));
    const steps = prep.index - prep.current;
    for (let i = 0; i < Math.abs(steps); i++) await press(c, steps > 0 ? 'ArrowDown' : 'ArrowUp');
    await settle(c);
    const now = await evaluate(c, `return norm(document.activeElement.selectedOptions[0].text);`);
    if (now !== label) fail(`keyboard left ${prep.what} on "${now}", not "${label}"`);
    console.log(`chose "${label}" in ${prep.what}`);
  },

  // hh press Enter | Escape | Tab
  async press(c, o) {
    await press(c, o._[0]);
    await settle(c);
    console.log('pressed ' + o._[0] + ' → ' + line(await where(c)));
  },

  // hh text  |  hh text --css "#needs-list"
  async text(c, o) {
    const t = await evaluate(c, `return scopeText(${JSON.stringify(o.css || null)});`);
    if (t === null) fail('nothing visible matches ' + o.css);
    console.log(t);
  },

  // hh expect --text "Needs you · 1" | --no-text "Trash" [--css sel]
  //           --role checkbox --name "Trash to the curb" --checked | --unchecked | --crossed
  async expect(c, o) {
    const problems = [];
    const scope = await evaluate(c, `return scopeText(${JSON.stringify(o.css || null)});`);
    if (scope === null) fail('nothing visible matches ' + o.css);
    if (o.text !== undefined && !scope.includes(o.text)) problems.push(`missing text "${o.text}"`);
    if (o['no-text'] !== undefined && scope.includes(o['no-text'])) problems.push(`unexpected text "${o['no-text']}"`);
    if (o.checked || o.unchecked || o.crossed || o.absent) {
      const st = await evaluate(c, `
        const found = locate(${JSON.stringify({ name: o.name, role: o.role, css: o.css && !o.text ? o.css : undefined, nth: o.nth })});
        if (found.error) return { absent: true, error: found.error };
        const el = found.el;
        const label = (el.labels && el.labels[0]) || el;
        return { checked: !!el.checked, crossed: getComputedStyle(label).textDecorationLine.includes('line-through'), what: describe(el) };
      `);
      if (o.absent) { if (!st.absent) problems.push(`${st.what} is still on screen`); }
      else if (st.absent) problems.push(`no element ${JSON.stringify({ role: o.role, name: o.name })}: ${st.error}`);
      else {
        if (o.checked && !st.checked) problems.push(`${st.what} is not checked`);
        if (o.unchecked && st.checked) problems.push(`${st.what} is checked`);
        if (o.crossed && !st.crossed) problems.push(`${st.what} is not crossed out`);
      }
    }
    if (problems.length) {
      console.error('hh: EXPECT FAILED: ' + problems.join('; '));
      console.error('--- visible text ---\n' + scope);
      process.exit(3);
    }
    console.log('expect ok: ' + JSON.stringify(Object.fromEntries(Object.entries(o).filter(([k]) => k !== '_'))));
  },

  // hh aria [name]  — prints the snapshot; with a name, also saves name.aria.txt
  async aria(c, o) {
    const snap = await ariaSnapshot(c);
    const w = await where(c);
    const body = `# ${line(w)}\n# ${w.url}\n${snap}\n`;
    if (o._[0]) {
      const p = evidencePath(o._[0], '.aria.txt');
      fs.writeFileSync(p, body);
      console.log('saved ' + p);
    }
    console.log(body);
  },

  // hh shot <name> [--viewport]  — full page by default
  async shot(c, o) {
    const name = o._[0];
    if (!name) fail('shot needs a name');
    // Full page: make the screen as tall as the page for one frame, so the
    // fixed bottom nav sits at the bottom instead of over the middle, then
    // put the phone size back.
    let tall = false;
    if (!o.viewport) {
      const m = await c.send('Page.getLayoutMetrics');
      const height = Math.ceil((m.cssContentSize || m.contentSize).height);
      if (height > 812) {
        await c.send('Emulation.setDeviceMetricsOverride', { width: 375, height, deviceScaleFactor: 2, mobile: true });
        tall = true;
        await evaluate(c, `window.scrollTo(0, 0); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));`);
      }
    }
    let data;
    try {
      ({ data } = await c.send('Page.captureScreenshot', { format: 'png' }));
    } finally {
      if (tall) await c.send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });
    }
    const p = evidencePath(name, '.png');
    fs.writeFileSync(p, Buffer.from(data, 'base64'));
    console.log('saved ' + p + '  (' + line(await where(c)) + ')');
  },

  // hh probe  — where the page is; used by doctor
  async probe(c) {
    console.log(JSON.stringify(await where(c)));
  },

  // hh wait --text "Cleared." [--ms 5000]
  async wait(c, o) {
    if (o.text === undefined) fail('wait needs --text');
    const ms = Number(o.ms || 5000);
    const ok = await evaluate(c, `
      const until = Date.now() + ${ms};
      while (Date.now() < until) {
        if (scopeText(null).includes(${JSON.stringify(o.text)})) return true;
        await new Promise(r => setTimeout(r, 100));
      }
      return false;
    `);
    if (!ok) fail(`"${o.text}" did not appear within ${ms} ms`, 3);
    console.log(`saw "${o.text}"`);
  }
};

const [cmd, ...rest] = process.argv.slice(2);
if (!commands[cmd]) fail('unknown command ' + cmd + '; one of ' + Object.keys(commands).join(', '));
const c = await connect();
try {
  await commands[cmd](c, parse(rest));
} catch (err) {
  fail(err.message);
} finally {
  c.close();
}
