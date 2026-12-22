'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { computeImportHash } = require('../controllers/transactionController');
const { detectAnomalies, getDemoOverview } = require('../services/overviewService');
const { categorizeDeterministically, parseReceiptDeterministically } = require('../controllers/aiController');
const { buildCacheKey, getCache, setCache, invalidateUserCache, clearAllCache } = require('../utils/cache');

test('computeImportHash is deterministic and per-user isolated', () => {
  const h1 = computeImportHash('userA', '2026-12-01', 450, 'UPI/SWIGGY/BLR');
  const h2 = computeImportHash('userA', '2026-12-01', 450.0, '  upi/swiggy/blr  ');
  const h3 = computeImportHash('userB', '2026-12-01', 450, 'UPI/SWIGGY/BLR');

  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
  assert.equal(h1.length, 64);
});

test('detectAnomalies flags expenses exceeding 2.5x category baseline', () => {
  const txs = [
    { _id: '1', type: 'expense', category: 'Food', amount: 250, description: 'Lunch', date: '2026-12-01' },
    { _id: '2', type: 'expense', category: 'Food', amount: 300, description: 'Dinner', date: '2026-12-02' },
    { _id: '3', type: 'expense', category: 'Food', amount: 280, description: 'Cafe', date: '2026-12-03' },
    { _id: '4', type: 'expense', category: 'Food', amount: 4200, description: 'Team Banquet', date: '2026-12-04' },
  ];

  const anomalies = detectAnomalies(txs);
  assert.equal(anomalies.length, 1);
  assert.equal(anomalies[0]._id, '4');
  assert.ok(anomalies[0].multiplier > 2.5);
});

test('categorizeDeterministically maps messy descriptions cleanly', () => {
  const swiggy = categorizeDeterministically('UPI/SWIGGY/BLR');
  assert.equal(swiggy.category, 'Food');
  assert.equal(swiggy.isRecurring, false);
  assert.ok(swiggy.confidence > 0.8);

  const netflix = categorizeDeterministically('NETFLIX.COM');
  assert.equal(netflix.category, 'Entertainment');
  assert.equal(netflix.isRecurring, true);

  const uber = categorizeDeterministically('UBER TRIP');
  assert.equal(uber.category, 'Transport');
});

test('parseReceiptDeterministically extracts merchant, amount, date, and category', () => {
  const parsed = parseReceiptDeterministically('SWIGGY INSTAMART\nDate: 2026-12-15\nGrand Total: ₹1,249.50');
  assert.equal(parsed.amount, 1249.5);
  assert.equal(parsed.date, '2026-12-15');
  assert.equal(parsed.category, 'Food');
});

test('analytics cache-aside stores and invalidates per user', () => {
  clearAllCache();
  const keyA = buildCacheKey('u1', 'analytics:overview', { mode: 'live' });
  const keyB = buildCacheKey('u2', 'analytics:overview', { mode: 'live' });

  setCache(keyA, { ok: 1 });
  setCache(keyB, { ok: 2 });

  assert.deepEqual(getCache(keyA), { ok: 1 });
  invalidateUserCache('u1');
  assert.equal(getCache(keyA), null);
  assert.deepEqual(getCache(keyB), { ok: 2 });
});

test('getDemoOverview returns non-empty telemetry for salaried and student modes', () => {
  const salaried = getDemoOverview('demo_salaried');
  const student = getDemoOverview('demo_student');

  assert.equal(salaried.monthlySeries.length, 6);
  assert.equal(student.monthlySeries.length, 6);
  assert.ok(salaried.spendBrackets.length === 4);
  assert.ok(salaried.sankeyData.nodes.length >= 5);
});
