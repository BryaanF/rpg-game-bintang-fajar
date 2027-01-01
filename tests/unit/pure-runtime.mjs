// Daftar modul runtime murni (tanpa DOM/audio/render) untuk unit test.
import { loadRuntime } from './loader.mjs';

export const PURE_FILES = [
  'js/config.js',
  'js/core/util.js',
  'js/core/rules.js',
  'js/data/items.js',
  'js/data/enemies.js',
  'js/data/world.js',
  'js/data/story.js',
  'js/core/state.js',
  'js/systems/quests.js',
  'js/systems/inventory.js',
  'js/systems/story.js',
  'js/systems/battle.js',
  'js/core/validate.js'
];

export function bootPure({ storage = null, globals = {} } = {}) {
  return loadRuntime(PURE_FILES, { storage, globals });
}
