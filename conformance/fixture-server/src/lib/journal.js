const entriesByKey = new Map();

/** Appends an entry that outlives one render pass, unlike Astro.locals. */
export function record(key, entry) {
  if (!entriesByKey.has(key)) entriesByKey.set(key, []);
  entriesByKey.get(key).push(entry);
}

export const readJournal = (key) => entriesByKey.get(key) ?? [];
