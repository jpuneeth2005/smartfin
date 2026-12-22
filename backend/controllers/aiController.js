'use strict';

const { z } = require('zod');
const Transaction = require('../models/Transaction');
const { getAnalyticsOverview } = require('../services/overviewService');
const { sendSuccess } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');

const categorizeSchema = z.object({
  description: z.string().trim().min(1).max(300),
  amount: z.coerce.number().positive().optional(),
});

const copilotSchema = z.object({
  question: z.string().trim().min(1).max(500),
  mode: z.enum(['live', 'demo_salaried', 'demo_student']).optional(),
});

const parseReceiptSchema = z.object({
  text: z.string().trim().min(1).max(2000),
});

const MERCHANT_RULES = [
  { pattern: /swiggy|zomato|ubereats|dominos|starbucks|cafe|restaurant|food/i, merchant: 'Food & Dining', category: 'Food', isRecurring: false, tags: ['dining', 'upi'] },
  { pattern: /netflix|spotify|prime|hotstar|youtube|cinema|pvr|bookmyshow/i, merchant: 'Streaming & Media', category: 'Entertainment', isRecurring: true, tags: ['subscription', 'media'] },
  { pattern: /uber|ola|rapido|metro|irctc|indigo|petrol|shell|fuel/i, merchant: 'Transit & Ride', category: 'Transport', isRecurring: false, tags: ['commute'] },
  { pattern: /amazon|flipkart|myntra|ajio|zara|mall|store/i, merchant: 'Retail & E-Commerce', category: 'Shopping', isRecurring: false, tags: ['shopping'] },
  { pattern: /jio|airtel|bescom|electricity|water|gas|broadband|rent|wifi/i, merchant: 'Utilities & Bills', category: 'Bills', isRecurring: true, tags: ['utility', 'monthly'] },
  { pattern: /apollo|pharmeasy|1mg|hospital|clinic|medplus|pharmacy/i, merchant: 'Healthcare & Pharmacy', category: 'Healthcare', isRecurring: false, tags: ['medical'] },
  { pattern: /udemy|coursera|books|tuition|college|exam|school/i, merchant: 'Education & Learning', category: 'Education', isRecurring: false, tags: ['learning'] },
  { pattern: /salary|payroll|stipend|freelance|dividend/i, merchant: 'Payroll Credit', category: 'Salary', isRecurring: true, tags: ['income'] },
];

function extractPrettyMerchant(raw) {
  const cleaned = String(raw || '')
    .replace(/^(UPI|IMPS|NEFT|POS|ATM)[/\-\s]*/i, '')
    .replace(/[/\-_]+/g, ' ')
    .replace(/\b(BLR|DEL|MUM|HYD|IND|IN|COM|PAY|TRIP)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'Merchant';
  return cleaned
    .split(' ')
    .slice(0, 3)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function categorizeDeterministically(description) {
  for (const rule of MERCHANT_RULES) {
    if (rule.pattern.test(description)) {
      const explicitName = extractPrettyMerchant(description);
      return {
        merchant: explicitName.length >= 3 ? explicitName : rule.merchant,
        category: rule.category,
        isRecurring: rule.isRecurring,
        confidence: 0.92,
        tags: rule.tags,
      };
    }
  }
  return {
    merchant: extractPrettyMerchant(description),
    category: 'Other',
    isRecurring: false,
    confidence: 0.62,
    tags: ['general'],
  };
}

function parseReceiptDeterministically(text) {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const amountMatch =
    text.match(/(?:total|amount|grand\s*total|paid|rs\.?|inr|₹)\s*[:\-]?\s*([0-9,]+(?:\.\d{1,2})?)/i) ||
    text.match(/([0-9,]+(?:\.\d{1,2})?)/);
  const amount = amountMatch ? Number(amountMatch[1].replace(/,/g, '')) : 0;

  const dateMatch =
    text.match(/(\d{4}-\d{2}-\d{2})/) ||
    text.match(/(\d{2}[\/\-]\d{2}[\/\-]\d{4})/);
  let date = new Date().toISOString().slice(0, 10);
  if (dateMatch) {
    const rawDate = dateMatch[1];
    if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
      date = rawDate;
    } else {
      const [dd, mm, yyyy] = rawDate.split(/[\/\-]/);
      date = `${yyyy}-${mm}-${dd}`;
    }
  }

  const firstLine = lines[0] || text.slice(0, 60);
  const catResult = categorizeDeterministically(text);

  return {
    merchant: extractPrettyMerchant(firstLine) || catResult.merchant,
    amount: Number.isFinite(amount) && amount > 0 ? amount : 0,
    date,
    category: catResult.category === 'Salary' ? 'Other' : catResult.category,
    confidence: amount > 0 ? 0.89 : 0.64,
  };
}

async function generateCopilotResponse(userId, question, mode) {
  const overview = await getAnalyticsOverview(userId, { mode });
  const q = question.toLowerCase();
  const { summary, categoryBreakdown, anomalies } = overview;

  const topCategory = categoryBreakdown[0] || { category: 'None', total: 0, pctOfExpense: 0 };

  if (q.includes('leak') || q.includes('biggest') || q.includes('top')) {
    return {
      answer: `Your largest spending category is ${topCategory.category} at ₹${topCategory.total.toLocaleString('en-IN')} (${topCategory.pctOfExpense}% of expenses). Trimming this by 15% would save roughly ₹${Math.round(topCategory.total * 0.15).toLocaleString('en-IN')} this month.`,
      highlights: [
        `Top Category: ${topCategory.category} (₹${topCategory.total.toLocaleString('en-IN')})`,
        `Daily Burn Rate: ₹${summary.burnRate.toLocaleString('en-IN')}/day`,
        `Anomalies Flagged: ${summary.anomalyCount}`,
      ],
      suggestedAction: {
        label: 'Review Budgets',
        route: '/budgets',
      },
    };
  }

  if (q.includes('forecast') || q.includes('end-of-month') || q.includes('balance')) {
    return {
      answer: `At your current burn rate of ₹${summary.burnRate.toLocaleString('en-IN')}/day, your projected month-end balance is ₹${summary.projectedMonthEndBalance.toLocaleString('en-IN')}. Safe-to-spend today is ₹${summary.safeToSpendToday.toLocaleString('en-IN')}.`,
      highlights: [
        `Projected Month-End: ₹${summary.projectedMonthEndBalance.toLocaleString('en-IN')}`,
        `Safe-to-Spend Today: ₹${summary.safeToSpendToday.toLocaleString('en-IN')}`,
        `Savings Rate: ${summary.savingsRate}%`,
      ],
      suggestedAction: {
        label: 'Open Analytics',
        route: '/analytics',
      },
    };
  }

  if (q.includes('duplicate') || q.includes('audit') || q.includes('anomal')) {
    const recentTx = mode === 'live' || !mode
      ? await Transaction.find({ user: userId }).sort({ date: -1 }).limit(100).lean()
      : [];
    const seen = new Set();
    let dupCount = 0;
    for (const tx of recentTx) {
      const key = `${new Date(tx.date).toISOString().slice(0, 10)}|${tx.amount}|${tx.category}`;
      if (seen.has(key)) dupCount += 1;
      seen.add(key);
    }
    return {
      answer: `Audit scan found ${dupCount} potential duplicate entries and ${anomalies.length} spending spike anomalies (>2.5× category baseline).`,
      highlights: [
        `Potential Duplicates: ${dupCount}`,
        `Spike Anomalies: ${anomalies.length}`,
        anomalies[0] ? `Largest Spike: ${anomalies[0].description} (₹${anomalies[0].amount.toLocaleString('en-IN')})` : 'No extreme spikes detected',
      ],
      suggestedAction: {
        label: 'Inspect Ledger',
        route: '/transactions',
      },
    };
  }

  if (q.includes('simulate') || q.includes('cut') || q.includes('15%')) {
    const foodCat = categoryBreakdown.find((c) => c.category.toLowerCase() === 'food') || topCategory;
    const saved = Math.round(foodCat.total * 0.15);
    return {
      answer: `Simulating a 15% reduction in ${foodCat.category} (₹${foodCat.total.toLocaleString('en-IN')}) frees up ₹${saved.toLocaleString('en-IN')} per month, lifting your projected month-end balance to ₹${(summary.projectedMonthEndBalance + saved).toLocaleString('en-IN')}.`,
      highlights: [
        `Target Category: ${foodCat.category}`,
        `Monthly Savings Gain: +₹${saved.toLocaleString('en-IN')}`,
        `New Projected Balance: ₹${(summary.projectedMonthEndBalance + saved).toLocaleString('en-IN')}`,
      ],
      suggestedAction: {
        label: 'Adjust Budget Cap',
        route: '/budgets',
      },
    };
  }

  return {
    answer: `Your net balance is ₹${summary.netBalance.toLocaleString('en-IN')} with a ${summary.savingsRate}% savings rate. ${topCategory.category} leads spending at ₹${topCategory.total.toLocaleString('en-IN')}.`,
    highlights: [
      `Income: ₹${summary.totalIncome.toLocaleString('en-IN')}`,
      `Expenses: ₹${summary.totalExpense.toLocaleString('en-IN')}`,
      `Safe-to-Spend Today: ₹${summary.safeToSpendToday.toLocaleString('en-IN')}`,
    ],
    suggestedAction: {
      label: 'View Dashboard',
      route: '/dashboard',
    },
  };
}

/**
 * POST /api/ai/categorize
 */
const categorize = asyncHandler(async (req, res) => {
  const result = categorizeDeterministically(req.body.description);
  return sendSuccess(res, result);
});

/**
 * POST /api/ai/copilot
 */
const copilot = asyncHandler(async (req, res) => {
  const result = await generateCopilotResponse(req.user._id, req.body.question, req.body.mode);
  return sendSuccess(res, result);
});

/**
 * POST /api/ai/parse-receipt
 */
const parseReceipt = asyncHandler(async (req, res) => {
  const result = parseReceiptDeterministically(req.body.text);
  return sendSuccess(res, result);
});

module.exports = {
  categorize,
  copilot,
  parseReceipt,
  categorizeSchema,
  copilotSchema,
  parseReceiptSchema,
  categorizeDeterministically,
  parseReceiptDeterministically,
};
