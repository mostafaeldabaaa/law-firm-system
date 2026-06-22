const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

/**
 * Runs after express-validator's check chains.
 * Collects any validation errors and forwards a single, consistent
 * AppError to the global error handler instead of each controller
 * having to check validationResult() manually.
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();

  const formatted = errors.array().map((e) => ({
    field: e.path,
    message: e.msg,
  }));

  return next(new AppError('Validation failed', 422, formatted));
};

module.exports = validate;
