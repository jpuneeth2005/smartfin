'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const statsService = require('../services/statsService');
const { savingsQueryValidator } = require('../middleware/analyticsValidators');
const { validationResult } = require('express-validator');

test('monthly savings follows the selected date range and zero-fills missing months', async (t) => {
  const originalAggregate = Transaction.aggregate;
  t.after(() => {
    Transaction.aggregate = originalAggregate;
  });

  const userId = new mongoose.Types.ObjectId();
  let pipeline;
  Transaction.aggregate = async (value) => {
    pipeline = value;
    return [
      { _id: { month: '2025-01', type: 'income' }, total: 2400 },
      { _id: { month: '2025-01', type: 'expense' }, total: 900 },
      { _id: { month: '2025-03', type: 'expense' }, total: 100 },
    ];
  };

  const result = await statsService.getMonthlySavings(userId, 12, {
    from: '2025-01-15',
    to: '2025-03-02',
  });

  assert.deepEqual(result.map((month) => month.month), ['2025-01', '2025-02', '2025-03']);
  assert.deepEqual(result.map((month) => month.savings), [1500, 0, -100]);
  assert.deepEqual(result.map((month) => month.label), ['Jan 2025', 'Feb 2025', 'Mar 2025']);
  assert.equal(pipeline[0].$match.user.toString(), userId.toString());
  assert.deepEqual(pipeline[0].$match.type, { $in: ['income', 'expense'] });
  assert.deepEqual(pipeline[0].$match.amount, { $type: 'number', $gte: 0.01, $lte: 10000000 });
  assert.equal(pipeline[0].$match.date.$gte.toISOString(), '2025-01-14T18:30:00.000Z');
  assert.equal(pipeline[0].$match.date.$lte.toISOString(), '2025-03-02T18:29:59.999Z');
});

test('monthly savings returns empty-period zeros when there are no transactions', async (t) => {
  const originalAggregate = Transaction.aggregate;
  t.after(() => {
    Transaction.aggregate = originalAggregate;
  });
  Transaction.aggregate = async () => [];

  const result = await statsService.getMonthlySavings(new mongoose.Types.ObjectId(), 12, {
    from: '2025-02-10',
    to: '2025-02-10',
  });

  assert.equal(result.length, 1);
  assert.equal(result[0].income, 0);
  assert.equal(result[0].expense, 0);
  assert.equal(result[0].savings, 0);
  assert.equal(result[0].savingsRate, 0);
});

test('monthly savings keeps the last-N-months behavior when no range is supplied', async (t) => {
  const originalAggregate = Transaction.aggregate;
  t.after(() => {
    Transaction.aggregate = originalAggregate;
  });
  Transaction.aggregate = async () => [];

  const result = await statsService.getMonthlySavings(new mongoose.Types.ObjectId(), 12);
  assert.equal(result.length, 12);
  assert.ok(result[0].month < result[11].month);
});

test('dashboard range totals use the same validated transaction values as analytics', async (t) => {
  const originalAggregate = Transaction.aggregate;
  t.after(() => {
    Transaction.aggregate = originalAggregate;
  });

  const userId = new mongoose.Types.ObjectId();
  const start = new Date('2025-01-01T00:00:00.000Z');
  const end = new Date('2025-01-31T23:59:59.999Z');
  let pipeline;
  Transaction.aggregate = async (value) => {
    pipeline = value;
    return [
      { _id: 'income', total: 100 },
      { _id: 'expense', total: 30 },
    ];
  };

  const result = await statsService.getTotalsForRange(userId, start, end);

  assert.deepEqual(result, { income: 100, expense: 30, savings: 70 });
  assert.equal(pipeline[0].$match.user.toString(), userId.toString());
  assert.deepEqual(pipeline[0].$match.type, { $in: ['income', 'expense'] });
  assert.deepEqual(pipeline[0].$match.amount, { $type: 'number', $gte: 0.01, $lte: 10000000 });
  assert.equal(pipeline[0].$match.date.$gte, start);
  assert.equal(pipeline[0].$match.date.$lte, end);
});

test('income and expense comparisons zero-fill each supported chronological period', async (t) => {
  const originalAggregate = Transaction.aggregate;
  t.after(() => {
    Transaction.aggregate = originalAggregate;
  });

  const userId = new mongoose.Types.ObjectId();
  const cases = [
    {
      groupBy: 'day',
      from: '2025-01-01',
      to: '2025-01-03',
      periods: ['2025-01-01', '2025-01-02', '2025-01-03'],
      populated: ['2025-01-01', '2025-01-03'],
      expectedNet: [100, 0, -30],
    },
    {
      groupBy: 'week',
      from: '2024-12-30',
      to: '2025-01-12',
      periods: ['2025-W01', '2025-W02'],
      populated: ['2025-W01', '2025-W02'],
      expectedNet: [100, -30],
    },
    {
      groupBy: 'month',
      from: '2024-12-01',
      to: '2025-02-01',
      periods: ['2024-12', '2025-01', '2025-02'],
      populated: ['2024-12', '2025-02'],
      expectedNet: [100, 0, -30],
    },
    {
      groupBy: 'year',
      from: '2023-12-01',
      to: '2025-02-01',
      periods: ['2023', '2024', '2025'],
      populated: ['2023', '2025'],
      expectedNet: [100, 0, -30],
    },
  ];

  for (const sample of cases) {
    let pipeline;
    Transaction.aggregate = async (value) => {
      pipeline = value;
      return [
        { _id: { period: sample.populated[0], type: 'income' }, total: 100 },
        { _id: { period: sample.populated[1], type: 'expense' }, total: 30 },
      ];
    };

    const result = await statsService.getIncomeVsExpense(userId, sample);
    assert.deepEqual(result.map((period) => period.key), sample.periods);
    assert.deepEqual(result.map((period) => period.net), sample.expectedNet);
    assert.equal(pipeline[0].$match.user.toString(), userId.toString());
    assert.deepEqual(pipeline[0].$match.type, { $in: ['income', 'expense'] });
    assert.deepEqual(pipeline[0].$match.amount, { $type: 'number', $gte: 0.01, $lte: 10000000 });
  }
});

test('savings endpoint validators reject reversed and invalid date ranges', async () => {
  const requests = [
    { query: { from: '2025-02-02', to: '2025-02-01' } },
    { query: { from: '2025-02-30', to: '2025-03-01' } },
    { query: { from: '2025-02-01' } },
  ];

  for (const req of requests) {
    await Promise.all(savingsQueryValidator.map((validator) => validator.run(req)));
    assert.equal(validationResult(req).isEmpty(), false);
  }

  const defaultRequest = { query: { months: '12' } };
  await Promise.all(savingsQueryValidator.map((validator) => validator.run(defaultRequest)));
  assert.equal(validationResult(defaultRequest).isEmpty(), true);
  assert.equal(defaultRequest.query.from, undefined);
  assert.equal(defaultRequest.query.to, undefined);
});
