'use strict';

const DEFAULT_TTL_MS = 60 * 1000; // 60 seconds
const store = new Map();

function buildCacheKey(userId, endpoint, query = {}) {
  const sortedEntries = Object.entries(query || {})
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .sort(([a], [b]) => a.localeCompare(b));
  return `${String(userId)}::${endpoint}::${JSON.stringify(sortedEntries)}`;
}

function getCache(key) {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return null;
  }
  return entry.value;
}

function setCache(key, value, ttlMs = DEFAULT_TTL_MS) {
  store.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
}

function invalidateUserCache(userId) {
  const prefix = `${String(userId)}::`;
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key);
    }
  }
}

function clearAllCache() {
  store.clear();
}

module.exports = {
  buildCacheKey,
  getCache,
  setCache,
  invalidateUserCache,
  clearAllCache,
};
