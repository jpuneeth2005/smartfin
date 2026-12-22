'use strict';

const TTL_MS = 10 * 60 * 1000; // 10 minutes
const seenKeys = new Map();

function pruneExpired() {
  const now = Date.now();
  for (const [k, entry] of seenKeys.entries()) {
    if (now > entry.expiresAt) {
      seenKeys.delete(k);
    }
  }
}

/**
 * Lightweight Idempotency-Key middleware for mutating routes.
 * Scoped by userId + method + path + key.
 */
function idempotency(req, res, next) {
  const rawKey = req.headers['idempotency-key'];
  if (!rawKey || typeof rawKey !== 'string' || !rawKey.trim()) {
    return next();
  }

  pruneExpired();
  const userId = req.user ? String(req.user._id) : 'anon';
  const cacheKey = `${userId}:${req.method}:${req.originalUrl}:${rawKey.trim()}`;
  const existing = seenKeys.get(cacheKey);

  if (existing && Date.now() <= existing.expiresAt) {
    res.setHeader('X-Idempotency-Replay', 'true');
    return res.status(existing.statusCode).json(existing.body);
  }

  const originalJson = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode >= 200 && res.statusCode < 300) {
      seenKeys.set(cacheKey, {
        statusCode: res.statusCode,
        body,
        expiresAt: Date.now() + TTL_MS,
      });
    }
    return originalJson(body);
  };

  return next();
}

module.exports = idempotency;
