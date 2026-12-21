// SPDX-License-Identifier: Apache-2.0
// Width rules for the settings drawer (the same as Front Desk's): opens 840px wide, never narrower than 560px, and a 48px
// strip of the page always stays visible so a click outside can still close it. The drawer sits on the right, so its width
// is the distance from the pointer to the right edge.
export const DRAWER_DEFAULT = 840;
export const DRAWER_MIN = 560;
export const KEEP_VISIBLE = 48;

export function clampDrawerWidth(width, viewport) {
  return Math.round(Math.max(Math.min(DRAWER_MIN, viewport), Math.min(width, viewport - KEEP_VISIBLE)));
}
export function widthFromPointer(clientX, viewport) { return clampDrawerWidth(viewport - clientX, viewport); }

/** What a key on the drawer's edge does to its width, or null when the key is not one of ours. */
export function widthFromKey(key, shift, width, viewport) {
  const step = shift ? 160 : 40;
  if (key === 'ArrowLeft') return clampDrawerWidth(width + step, viewport);
  if (key === 'ArrowRight') return clampDrawerWidth(width - step, viewport);
  if (key === 'Home') return clampDrawerWidth(DRAWER_MIN, viewport);
  if (key === 'End') return clampDrawerWidth(viewport, viewport);
  if (key === 'Enter') return clampDrawerWidth(DRAWER_DEFAULT, viewport);
  return null;
}
