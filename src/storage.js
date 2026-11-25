// Browser storage keys (localStorage) start with "atlas-cognita." (the game's
// name since 2026-11-25). Before that they started with "geo-trainer.". The
// first page loaded after the rename moves each old key to its new name
// (unless that is already set) and removes the old one, so the remembered
// settings, picks and stats state carry over. Every module that reads a key
// imports this file, so the move happens before any read. The frozen
// sketches keep their own keys ("geo-trainer.sketch-…").

export const KEY_PREFIX = 'atlas-cognita.';
export const OLD_PREFIX = 'geo-trainer.';

export function moveOldKeys(store = globalThis.localStorage) {
  try {
    const old = [];
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i);
      if (k?.startsWith(OLD_PREFIX) && !k.startsWith(OLD_PREFIX + 'sketch-')) old.push(k);
    }
    for (const k of old) {
      const next = KEY_PREFIX + k.slice(OLD_PREFIX.length);
      if (store.getItem(next) === null) store.setItem(next, store.getItem(k));
      store.removeItem(k);
    }
    return old.length;
  } catch {
    return 0;  // storage blocked (a private window): nothing to move
  }
}

moveOldKeys();
