const { body } = require('express-validator');
const { CASE_STATUSES } = require('../models/Case');

const createCaseValidator = [
  body('title').trim().notEmpty().withMessage('Case title is required'),
  body('caseType').trim().notEmpty().withMessage('Case type is required'),
  body('client').isMongoId().withMessage('A valid client id is required'),
  body('leadLawyer').isMongoId().withMessage('A valid lead lawyer id is required'),
  body('assignedLawyers').optional().isArray().withMessage('assignedLawyers must be an array of ids'),
  body('estimatedValue').optional().isFloat({ min: 0 }),
];

const updateCaseStatusValidator = [
  body('status').isIn(CASE_STATUSES).withMessage(`Status must be one of: ${CASE_STATUSES.join(', ')}`),
  body('note').optional().isString(),
];

const addCaseNoteValidator = [
  body('description').trim().notEmpty().withMessage('Note description is required'),
];

module.exports = { createCaseValidator, updateCaseStatusValidator, addCaseNoteValidator };
