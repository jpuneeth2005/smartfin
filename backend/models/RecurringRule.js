'use strict';

const mongoose = require('mongoose');
const { ALL_CATEGORIES, INCOME_CATEGORIES, EXPENSE_CATEGORIES } = require('../config/constants');

const recurringRuleSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    type: {
      type: String,
      enum: ['income', 'expense'],
      required: true,
    },
    category: {
      type: String,
      required: true,
      enum: ALL_CATEGORIES,
      validate: {
        validator: function (v) {
          if (this.type === 'income') return INCOME_CATEGORIES.includes(v);
          if (this.type === 'expense') return EXPENSE_CATEGORIES.includes(v);
          return false;
        },
        message: (props) => `Category "${props.value}" is not valid for the given rule type`,
      },
    },
    amount: {
      type: Number,
      required: true,
      min: 0.01,
      max: 10000000,
    },
    frequency: {
      type: String,
      enum: ['monthly', 'weekly'],
      default: 'monthly',
    },
    nextRunDate: {
      type: Date,
      required: true,
      index: true,
    },
    active: {
      type: Boolean,
      default: true,
    },
    lastRunAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

recurringRuleSchema.index({ userId: 1, active: 1, nextRunDate: 1 });

module.exports = mongoose.model('RecurringRule', recurringRuleSchema);
