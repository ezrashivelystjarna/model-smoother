// SPDX-License-Identifier: Apache-2.0
// The settings panel keeps what it saves (published look, draft, saved palettes) as text under short keys. This adapter
// holds them in one plain object; that object is what gets written to look.json when the look is published.

/** A storage adapter for the panel: get(key) and set(key, value), both returning promises. */
export function createAdapter(bag = {}) {
  return {
    bag,
    get: async key => (typeof bag[key] === 'string' ? bag[key] : null),
    set: async (key, value) => { bag[key] = String(value); },
  };
}

/** The saved state (look.json text) as a plain object of strings. Anything else is ignored: the file may be hand-edited. */
export function parseLookJson(text) {
  try {
    const raw = JSON.parse(text);
    const out = {};
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) for (const [k, v] of Object.entries(raw)) if (/^[\w.-]{1,80}$/.test(k) && typeof v === 'string') out[k] = v;
    return out;
  } catch { return {}; }
}

/** The published look as the text of look.css: a plain note on top, then the CSS the recipe makes. */
export function lookCssText(css) {
  return '/* SPDX-License-Identifier: Apache-2.0 */\n/* The published look. Written by the private look editor (admin/); do not edit by hand. */\n' + css.trim() + '\n';
}
