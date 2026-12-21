// SPDX-License-Identifier: Apache-2.0
// The private look editor: the real page in a frame, with Fournee's settings button, right-hand drawer and four-step panel
// added on top of it (the panel's scripts run inside the frame, so every change shows live on the page itself).
// Publish writes look.css (the public page's look) and look.json (to carry on editing) through the local admin server.
import { DRAWER_DEFAULT, clampDrawerWidth, widthFromPointer, widthFromKey } from './drawer.js';
import { createAdapter, parseLookJson, lookCssText } from './look-store.js';

const ROOT = new URL('../', import.meta.url);
const PANEL = new URL('vendor/fournee/panel/', ROOT);
const FONTS_ABS = new URL('vendor/fournee/fonts', ROOT).pathname;   // where the panel previews faces from (this server)
const FONTS_REL = 'vendor/fournee/fonts';                           // how look.css names them, relative to look.css itself
const SCRIPTS = ['tokens', 'readability', 'gallery', 'fills', 'store', 'panel', 'type-tokens', 'library', 'fontface', 'typecheck', 'licence',
  'fd-gallery', 'emit', 'recipe', 'fd-panel', 'sprinkles', 'standards', 'pass', 'passview', 'shell', 'steps', 'apply'];
const STYLES = ['panel', 'fd-panel', 'shell', 'passview'];
const MARK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" transform="rotate(-14 12 12)" d="M5.5 10.6C3.4 10.4 2.6 8 3.7 6.2 5 4.1 8.3 3 12 3s7 1.1 8.3 3.2c1.1 1.8.3 4.2-1.8 4.4v8.9a1.5 1.5 0 0 1-1.5 1.5H7a1.5 1.5 0 0 1-1.5-1.5z"/></svg>';

const frame = document.getElementById('page');

async function save(name, text) {
  const r = await fetch(new URL(`__save?name=${name}`, ROOT), { method: 'POST', headers: { 'content-type': 'text/plain' }, body: text });
  if (!r.ok) throw new Error((await r.text()) || `could not save ${name}`);
}
async function readBag() {
  try { const r = await fetch(new URL('look.json', ROOT), { cache: 'no-store' }); return r.ok ? parseLookJson(await r.text()) : {}; } catch { return {}; }
}

function init(win) {
  const doc = win.document;
  if (doc.getElementById('fk-open')) return;
  const el = (tag, attrs = {}, kids = []) => { const e = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); e.append(...kids); return e; };

  const link = el('link', { rel: 'stylesheet', href: new URL('admin/admin.css', ROOT).href });
  doc.head.append(link);

  const button = el('button', { type: 'button', id: 'fk-open', class: 'fk-btn', title: 'Fournee settings', 'aria-label': 'Fournee settings', 'aria-haspopup': 'dialog' });
  button.innerHTML = MARK;
  const scrim = el('div', { class: 'fk-scrim', hidden: '' });
  const edge = el('div', { class: 'fk-edge', role: 'separator', 'aria-orientation': 'vertical', tabindex: '0', title: 'Drag to resize · double-click to reset',
    'aria-label': 'Drag to resize the settings panel. Double-click to reset.' });
  const close = el('button', { type: 'button', class: 'fk-close fd-ui--button', 'aria-label': 'Close settings' }, ['Close']);
  const title = el('h2', { class: 'fd-heading-md', tabindex: '-1' }, ['Fournee settings']);
  const holder = el('div', { class: 'fk-panel' });
  const status = el('p', { class: 'fk-status fd-ui', role: 'status' });
  const drawer = el('div', { class: 'fk-drawer', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Fournee settings', hidden: '' }, [
    edge, el('div', { class: 'fk-head' }, [title, close]),
    el('div', { class: 'fk-body' }, [el('section', {}, [el('h3', { class: 'fd-heading-sm' }, ['Look']), holder])]), status]);
  doc.body.append(button, scrim, drawer);

  const adapter = createAdapter(), bagReady = readBag().then(b => Object.assign(adapter.bag, b));
  let steps = null, panelReady = null, width = DRAWER_DEFAULT, opening = 0;
  const say = (text, bad) => { status.textContent = text; if (bad) status.setAttribute('data-bad', ''); else status.removeAttribute('data-bad'); };
  const setWidth = w => { width = clampDrawerWidth(w, win.innerWidth); drawer.style.setProperty('--fk-width', width + 'px'); edge.setAttribute('aria-valuenow', String(width)); };
  setWidth(width);

  function loadPanel() {
    panelReady ||= (async () => {
      for (const s of STYLES) doc.head.append(el('link', { rel: 'stylesheet', href: new URL(s + '.css', PANEL).href }));
      for (const s of SCRIPTS) await new Promise((ok, bad) => {
        const t = doc.createElement('script'); t.async = false; t.src = new URL(s + '.js', PANEL).href;
        t.onload = () => ok(); t.onerror = () => bad(new Error('could not load ' + s + '.js')); doc.head.append(t);
      });
    })().catch(e => { panelReady = null; throw e; });
    return panelReady;
  }

  /** The published look goes back on the page: the draft's inline colours and live type style are removed. */
  function restorePublished() {
    const st = doc.documentElement.style;
    for (let i = st.length - 1; i >= 0; i--) if (st.item(i).startsWith('--fr-')) st.removeProperty(st.item(i));
    const live = doc.getElementById('fontdant-live'); if (live) live.textContent = '';
    holder.textContent = ''; steps = null;
  }

  async function publish() {
    try {
      say('Saving…');
      const css = win.MiseApply.css(steps.recipe(), { baseUrl: FONTS_REL });
      await save('look.json', JSON.stringify(adapter.bag, null, 2) + '\n');
      await save('look.css', lookCssText(css));
      const l = doc.querySelector('link[rel="stylesheet"][href^="look.css"]');
      if (l) l.setAttribute('href', 'look.css?v=' + Date.now());
      say('Published. look.css is saved; the public page paints it.');
    } catch (e) { say('Not saved: ' + (e && e.message ? e.message : e), true); }
  }

  async function open() {
    const mine = ++opening;
    drawer.hidden = false; scrim.hidden = false; say('Loading the panel…'); title.focus();
    try {
      await Promise.all([loadPanel(), bagReady]);
      if (mine !== opening || drawer.hidden) return;
      holder.textContent = '';
      const dark = win.matchMedia && win.matchMedia('(prefers-color-scheme: dark)').matches;
      const base = dark ? win.FrostingTokens.dark : win.FrostingTokens.light;
      steps = win.KitchenSteps.mount(holder, {
        colours: { store: win.FrostingStore.createStore(adapter, base), target: doc.documentElement },
        type: { store: win.FontdantPanel.createStore(adapter), fontShelf: win.FontdantPanel.createShelf(adapter), client: 'Model Smoother',
                baseUrl: FONTS_ABS, metricsUrl: new URL('metrics.js', PANEL).href },
        sprinkles: win.KitchenSprinkles.store(adapter),
        name: 'Model Smoother', client: 'Model Smoother', designColors: () => base, handoff: true, handoffName: 'Model Smoother look',
        onPublished: publish,
      });
      say('Changes show on the page as you try them. Nothing is kept until Publish.');
    } catch (e) { say('The panel did not load: ' + (e && e.message ? e.message : e), true); }
  }
  function shut() {
    if (drawer.hidden) return;
    opening++; drawer.hidden = true; scrim.hidden = true; restorePublished(); say(''); button.focus();
  }

  button.addEventListener('click', open);
  close.addEventListener('click', shut);
  // a click on the dimmed page closes it; a drag that starts inside the drawer and ends outside does not (the press must start on the scrim)
  let pressedScrim = false;
  scrim.addEventListener('pointerdown', () => { pressedScrim = true; });
  scrim.addEventListener('click', () => { if (pressedScrim) shut(); pressedScrim = false; });
  doc.addEventListener('keydown', e => {
    if (drawer.hidden) return;
    if (e.key === 'Escape') { shut(); return; }
    if (e.key === 'Tab') {
      const f = [...drawer.querySelectorAll('button, [href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])')].filter(n => !n.disabled && n.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1], a = doc.activeElement;
      if (e.shiftKey && (a === first || !drawer.contains(a))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (a === last || !drawer.contains(a))) { e.preventDefault(); first.focus(); }
    }
  });
  edge.addEventListener('pointerdown', e => { if (e.button !== 0) return; e.preventDefault(); edge.setPointerCapture(e.pointerId); edge.setAttribute('data-dragging', ''); drawer.setAttribute('data-dragging', ''); });
  edge.addEventListener('pointermove', e => { if (edge.hasAttribute('data-dragging')) setWidth(widthFromPointer(e.clientX, win.innerWidth)); });
  const drop = e => { edge.removeAttribute('data-dragging'); drawer.removeAttribute('data-dragging'); if (edge.hasPointerCapture(e.pointerId)) edge.releasePointerCapture(e.pointerId); };
  edge.addEventListener('pointerup', drop); edge.addEventListener('pointercancel', drop);
  edge.addEventListener('dblclick', () => setWidth(DRAWER_DEFAULT));
  edge.addEventListener('keydown', e => { const w = widthFromKey(e.key, e.shiftKey, width, win.innerWidth); if (w !== null) { e.preventDefault(); setWidth(w); } });
  win.addEventListener('resize', () => setWidth(width));
}

function ready() { const d = frame.contentDocument; return d && d.readyState === 'complete' && d.getElementById('view'); }
frame.addEventListener('load', () => init(frame.contentWindow));
if (ready()) init(frame.contentWindow);
