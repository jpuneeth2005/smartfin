'use strict';

const { validationResult } = require('express-validator');
const { sendError } = require('../utils/apiResponse');

const validate = (req, res, next) => {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const errors = result.array().map((err) => ({ field: err.path, msg: err.msg }));
    return sendError(res, 'Validation failed', 400, errors);
  }
  return next();
};

/**
 * Zod validation middleware factory.
 * Usage: validate.zod(schema) or validateZod(schema, 'body' | 'query')
 */
const validateZod = (schema, source = 'body') => (req, res, next) => {
  const parsed = schema.safeParse(req[source]);
  if (!parsed.success) {
    const errors = parsed.error.issues.map((issue) => ({
      field: issue.path.join('.') || source,
      msg: issue.message,
    }));
    return sendError(res, 'Validation failed', 400, errors);
  }
  req[source] = parsed.data;
  return next();
};

validate.zod = validateZod;
validate.validateZod = validateZod;

module.exports = validate;
