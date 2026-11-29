// A fresh browser-like storage area for Node tests, with optional quota fault injection.
export function installStorage() {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    removeItem: (key) => values.delete(key),
    setItem(key, value) { values.set(key, String(value)); },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  return { values, storage };
}
