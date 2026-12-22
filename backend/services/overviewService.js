'use strict';

const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const { currentMonthKey, getISTParts, monthRange, parseDateInput, endOfDayIST } = require('../utils/dateRange');

function round2(val) {
  return Number((Number(val) || 0).toFixed(2));
}

function getLastNMonthKeys(n = 6, refDate = new Date()) {
  const { year, month } = getISTParts(refDate);
  const keys = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    let m = month - i;
    let y = year;
    while (m <= 0) {
      m += 12;
      y -= 1;
    }
    keys.push(`${y}-${String(m).padStart(2, '0')}`);
  }
  return keys;
}

function detectAnomalies(transactions = []) {
  const byCat = new Map();
  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    if (!byCat.has(tx.category)) byCat.set(tx.category, []);
    byCat.get(tx.category).push(tx);
  }

  const anomalies = [];
  for (const [category, list] of byCat.entries()) {
    if (list.length < 3) continue;
    const amounts = list.map((t) => t.amount).sort((a, b) => a - b);
    const mid = Math.floor(amounts.length / 2);
    const median = amounts.length % 2 === 0 ? (amounts[mid - 1] + amounts[mid]) / 2 : amounts[mid];
    const mean = amounts.reduce((s, a) => s + a, 0) / amounts.length;
    const baseline = Math.max(median, mean);
    const threshold = baseline * 2.5;

    for (const tx of list) {
      if (tx.amount > threshold && threshold > 0) {
        anomalies.push({
          _id: tx._id,
          category,
          amount: round2(tx.amount),
          baseline: round2(baseline),
          multiplier: round2(tx.amount / baseline),
          description: tx.description || tx.merchant || category,
          date: tx.date,
        });
      }
    }
  }
  return anomalies.sort((a, b) => b.amount - a.amount).slice(0, 10);
}

function buildSankeyData(totalIncome, categoryMap) {
  const needs = (categoryMap.Food || 0) + (categoryMap.Healthcare || 0) + (categoryMap.Education || 0);
  const wants = (categoryMap.Shopping || 0) + (categoryMap.Entertainment || 0) + (categoryMap.Other || 0);
  const bills = (categoryMap.Bills || 0) + (categoryMap.Transport || 0);
  const totalOut = needs + wants + bills;
  const savings = Math.max(0, round2(totalIncome - totalOut));
  const investments = round2(savings * 0.45);
  const liquidSavings = round2(savings - investments);

  const nodes = [
    { name: 'Income Sources' },
    { name: 'Needs' },
    { name: 'Wants' },
    { name: 'Bills & Transit' },
    { name: 'Investments' },
    { name: 'Savings' },
  ];

  const links = [
    { source: 'Income Sources', target: 'Needs', value: round2(needs) || 1 },
    { source: 'Income Sources', target: 'Wants', value: round2(wants) || 1 },
    { source: 'Income Sources', target: 'Bills & Transit', value: round2(bills) || 1 },
    { source: 'Income Sources', target: 'Investments', value: investments || 1 },
    { source: 'Income Sources', target: 'Savings', value: liquidSavings || 1 },
  ];

  return { nodes, links };
}

function getDemoOverview(mode) {
  const isStudent = mode === 'demo_student';
  const monthKeys = getLastNMonthKeys(6);

  const baseIncome = isStudent ? 24000 : 125000;
  const monthlySeries = [];
  let cumulative = 0;

  monthKeys.forEach((m, idx) => {
    const inc = round2(baseIncome + (idx % 2 === 0 ? 1500 : 0));
    const exp = round2(
      isStudent
        ? 15500 + ((idx * 1100) % 3800)
        : 64000 + ((idx * 5300) % 14000)
    );
    const net = round2(inc - exp);
    cumulative = round2(cumulative + net);
    monthlySeries.push({ month: m, income: inc, expense: exp, net, cumulativeSavings: cumulative });
  });

  const latest = monthlySeries[monthlySeries.length - 1];
  const categoryBreakdown = isStudent
    ? [
        { category: 'Food', total: 5400, count: 18, pctOfExpense: 31.8, cap: 6000, capPct: 90 },
        { category: 'Education', total: 3800, count: 4, pctOfExpense: 22.4, cap: 4500, capPct: 84.4 },
        { category: 'Transport', total: 2200, count: 14, pctOfExpense: 12.9, cap: 2500, capPct: 88 },
        { category: 'Entertainment', total: 2400, count: 6, pctOfExpense: 14.1, cap: 2000, capPct: 120 },
        { category: 'Bills', total: 1900, count: 3, pctOfExpense: 11.2, cap: 2500, capPct: 76 },
        { category: 'Shopping', total: 1300, count: 3, pctOfExpense: 7.6, cap: 2000, capPct: 65 },
      ]
    : [
        { category: 'Bills', total: 24500, count: 6, pctOfExpense: 35.5, cap: 28000, capPct: 87.5 },
        { category: 'Food', total: 14800, count: 24, pctOfExpense: 21.4, cap: 16000, capPct: 92.5 },
        { category: 'Shopping', total: 11200, count: 8, pctOfExpense: 16.2, cap: 10000, capPct: 112 },
        { category: 'Transport', total: 7400, count: 15, pctOfExpense: 10.7, cap: 9000, capPct: 82.2 },
        { category: 'Healthcare', total: 5800, count: 3, pctOfExpense: 8.4, cap: 8000, capPct: 72.5 },
        { category: 'Entertainment', total: 5300, count: 5, pctOfExpense: 7.7, cap: 6000, capPct: 88.3 },
      ];

  const categoryMap = Object.fromEntries(categoryBreakdown.map((c) => [c.category, c.total]));
  const spendBrackets = isStudent
    ? [
        { label: '< ₹500', count: 28, total: 6400, pct: 58.3 },
        { label: '₹500–₹2k', count: 14, total: 6800, pct: 29.2 },
        { label: '₹2k–₹10k', count: 6, total: 3800, pct: 12.5 },
        { label: '₹10k+', count: 0, total: 0, pct: 0 },
      ]
    : [
        { label: '< ₹500', count: 24, total: 6900, pct: 39.3 },
        { label: '₹500–₹2k', count: 22, total: 21400, pct: 36.1 },
        { label: '₹2k–₹10k', count: 12, total: 26700, pct: 19.7 },
        { label: '₹10k+', count: 3, total: 14000, pct: 4.9 },
      ];

  const today = new Date();
  const dailyHeatmap = Array.from({ length: 90 }, (_, idx) => {
    const d = new Date(today.getTime() - (89 - idx) * 86400000);
    const iso = d.toISOString().slice(0, 10);
    const spike = idx % 17 === 0 ? 3 : 1;
    return {
      date: iso,
      total: round2((isStudent ? 320 : 1450) * spike + ((idx * 173) % 420)),
      count: spike,
    };
  });

  const anomalies = [
    {
      _id: `demo-anom-${mode}`,
      category: isStudent ? 'Entertainment' : 'Shopping',
      amount: isStudent ? 2100 : 8900,
      baseline: isStudent ? 650 : 2400,
      multiplier: isStudent ? 3.23 : 3.71,
      description: isStudent ? 'Concert & Weekend Pass' : 'Electronics Store Purchase',
      date: new Date(today.getTime() - 3 * 86400000).toISOString(),
    },
  ];

  const burnRate = round2(latest.expense / 30);
  const safeToSpendToday = round2(Math.max(0, (latest.income - latest.expense) / 15));

  return {
    mode,
    summary: {
      totalIncome: latest.income,
      totalExpense: latest.expense,
      netBalance: latest.net,
      savingsRate: latest.income > 0 ? round2((latest.net / latest.income) * 100) : 0,
      burnRate,
      safeToSpendToday,
      projectedMonthEndBalance: round2(latest.net - burnRate * 5),
      anomalyCount: anomalies.length,
    },
    monthlySeries,
    categoryBreakdown,
    spendBrackets,
    sankeyData: buildSankeyData(latest.income, categoryMap),
    dailyHeatmap,
    anomalies,
  };
}

async function getAnalyticsOverview(userId, query = {}) {
  const { mode, from, to } = query;
  if (mode === 'demo_salaried' || mode === 'demo_student') {
    return getDemoOverview(mode);
  }

  const userObjectId = new mongoose.Types.ObjectId(userId);
  const now = new Date();
  const sixMonthKeys = getLastNMonthKeys(6, now);
  const sixMonthStart = monthRange(sixMonthKeys[0]).start;
  const heatmapStart = new Date(now.getTime() - 365 * 86400000);

  const rangeMatch = { user: userObjectId };
  if (from || to) {
    rangeMatch.date = {};
    if (from) rangeMatch.date.$gte = parseDateInput(from);
    if (to) rangeMatch.date.$lte = endOfDayIST(parseDateInput(to));
  }

  const currentMonth = currentMonthKey(now);
  const { start: currMonthStart, end: currMonthEnd } = monthRange(currentMonth);

  const [facetResult] = await Transaction.aggregate([
    { $match: { user: userObjectId } },
    {
      $facet: {
        totals: [
          ...(from || to ? [{ $match: { date: rangeMatch.date } }] : []),
          { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } },
        ],
        monthly: [
          { $match: { date: { $gte: sixMonthStart } } },
          {
            $group: {
              _id: {
                month: { $dateToString: { format: '%Y-%m', date: '$date', timezone: '+05:30' } },
                type: '$type',
              },
              total: { $sum: '$amount' },
            },
          },
        ],
        categories: [
          {
            $match: {
              type: 'expense',
              ...(from || to ? { date: rangeMatch.date } : { date: { $gte: currMonthStart, $lte: currMonthEnd } }),
            },
          },
          {
            $group: {
              _id: '$category',
              total: { $sum: '$amount' },
              count: { $sum: 1 },
            },
          },
          { $sort: { total: -1 } },
        ],
        spendBrackets: [
          {
            $match: {
              type: 'expense',
              ...(from || to ? { date: rangeMatch.date } : {}),
            },
          },
          {
            $bucket: {
              groupBy: '$amount',
              boundaries: [0, 500, 2000, 10000, 10000001],
              default: 'Other',
              output: {
                count: { $sum: 1 },
                total: { $sum: '$amount' },
              },
            },
          },
        ],
        dailyHeatmap: [
          { $match: { type: 'expense', date: { $gte: from ? parseDateInput(from) : heatmapStart } } },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$date', timezone: '+05:30' } },
              total: { $sum: '$amount' },
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
        ],
      },
    },
  ]);

  let totalIncome = 0;
  let totalExpense = 0;
  (facetResult?.totals || []).forEach((t) => {
    if (t._id === 'income') totalIncome = round2(t.total);
    if (t._id === 'expense') totalExpense = round2(t.total);
  });

  const netBalance = round2(totalIncome - totalExpense);
  const savingsRate = totalIncome > 0 ? round2((netBalance / totalIncome) * 100) : 0;

  // Monthly series guaranteed 6 zero-filled months
  const monthlyLookup = {};
  (facetResult?.monthly || []).forEach((m) => {
    const key = m._id.month;
    if (!monthlyLookup[key]) monthlyLookup[key] = { income: 0, expense: 0 };
    monthlyLookup[key][m._id.type] = round2(m.total);
  });

  let cumulativeSavings = 0;
  const monthlySeries = sixMonthKeys.map((month) => {
    const entry = monthlyLookup[month] || { income: 0, expense: 0 };
    const net = round2(entry.income - entry.expense);
    cumulativeSavings = round2(cumulativeSavings + net);
    return { month, income: entry.income, expense: entry.expense, net, cumulativeSavings };
  });

  const budgets = await Budget.find({ user: userObjectId, month: currentMonth }).lean();
  const budgetMap = Object.fromEntries(budgets.map((b) => [b.category, b.limit]));

  const totalCatExpense = (facetResult?.categories || []).reduce((s, c) => s + c.total, 0);
  const categoryMap = {};
  const categoryBreakdown = (facetResult?.categories || []).map((c) => {
    const total = round2(c.total);
    categoryMap[c._id] = total;
    const cap = budgetMap[c._id] || null;
    return {
      category: c._id,
      total,
      count: c.count,
      pctOfExpense: totalCatExpense > 0 ? round2((total / totalCatExpense) * 100) : 0,
      cap,
      capPct: cap ? round2((total / cap) * 100) : null,
    };
  });

  const bracketLabels = {
    0: '< ₹500',
    500: '₹500–₹2k',
    2000: '₹2k–₹10k',
    10000: '₹10k+',
  };
  const bracketOrder = [0, 500, 2000, 10000];
  const bracketMap = Object.fromEntries((facetResult?.spendBrackets || []).map((b) => [b._id, b]));
  const totalBracketCount = Object.values(bracketMap).reduce((s, b) => s + (b.count || 0), 0);

  const spendBrackets = bracketOrder.map((boundary) => {
    const b = bracketMap[boundary] || { count: 0, total: 0 };
    return {
      label: bracketLabels[boundary],
      count: b.count,
      total: round2(b.total),
      pct: totalBracketCount > 0 ? round2((b.count / totalBracketCount) * 100) : 0,
    };
  });

  const dailyHeatmap = (facetResult?.dailyHeatmap || []).map((d) => ({
    date: d._id,
    total: round2(d.total),
    count: d.count,
  }));

  const recentExpenses = await Transaction.find({
    user: userObjectId,
    type: 'expense',
    date: { $gte: sixMonthStart },
  })
    .select('category amount description merchant date type')
    .lean();
  const anomalies = detectAnomalies(recentExpenses);

  const { day } = getISTParts(now);
  const daysElapsed = Math.max(1, day);
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const remainingDays = Math.max(1, daysInMonth - daysElapsed + 1);

  const currentMonthEntry = monthlySeries[monthlySeries.length - 1] || { income: 0, expense: 0 };
  const burnRate = round2(currentMonthEntry.expense / daysElapsed);
  const safeToSpendToday = round2(
    Math.max(0, (currentMonthEntry.income - currentMonthEntry.expense) / remainingDays)
  );
  const projectedMonthEndBalance = round2(
    netBalance - burnRate * Math.max(0, daysInMonth - daysElapsed)
  );

  return {
    mode: 'live',
    summary: {
      totalIncome,
      totalExpense,
      netBalance,
      savingsRate,
      burnRate,
      safeToSpendToday,
      projectedMonthEndBalance,
      anomalyCount: anomalies.length,
    },
    monthlySeries,
    categoryBreakdown,
    spendBrackets,
    sankeyData: buildSankeyData(totalIncome, categoryMap),
    dailyHeatmap,
    anomalies,
  };
}

module.exports = {
  getAnalyticsOverview,
  getDemoOverview,
  detectAnomalies,
};
