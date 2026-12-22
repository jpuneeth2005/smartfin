'use strict';

const cron = require('node-cron');
const RecurringRule = require('../models/RecurringRule');
const Transaction = require('../models/Transaction');
const { invalidateUserCache } = require('./cache');

let task = null;

function computeNextRunDate(currentDate, frequency) {
  const d = new Date(currentDate);
  if (frequency === 'weekly') {
    d.setDate(d.getDate() + 7);
  } else {
    d.setMonth(d.getMonth() + 1);
  }
  return d;
}

async function processDueRecurringRules() {
  const now = new Date();
  const dueRules = await RecurringRule.find({
    active: true,
    nextRunDate: { $lte: now },
  }).limit(100);

  for (const rule of dueRules) {
    await Transaction.create({
      user: rule.userId,
      type: rule.type,
      category: rule.category,
      amount: rule.amount,
      description: `${rule.title} (Recurring)`,
      date: now,
      source: 'recurring',
      categorySource: 'system',
    });

    rule.lastRunAt = now;
    rule.nextRunDate = computeNextRunDate(rule.nextRunDate, rule.frequency);
    await rule.save();
    invalidateUserCache(rule.userId);
  }
}

function startRecurringCron() {
  if (process.env.NODE_ENV === 'test' || task) return null;
  task = cron.schedule('0 * * * *', () => {
    processDueRecurringRules().catch((err) => {
      console.error('Recurring cron error:', err.message);
    });
  });
  return task;
}

function stopRecurringCron() {
  if (task) {
    task.stop();
    task = null;
  }
}

module.exports = {
  startRecurringCron,
  stopRecurringCron,
  processDueRecurringRules,
};
