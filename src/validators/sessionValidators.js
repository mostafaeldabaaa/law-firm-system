const { body } = require('express-validator');

const createSessionValidator = [
  body('case').isMongoId().withMessage('A valid case id is required'),
  body('title').trim().notEmpty().withMessage('Session title is required'),
  body('lawyer').isMongoId().withMessage('A valid lawyer id is required'),
  body('startTime').isISO8601().withMessage('A valid startTime is required'),
  body('endTime').isISO8601().withMessage('A valid endTime is required'),
  body('type').optional().isIn(['court_hearing', 'client_meeting', 'internal_review', 'mediation']),
];

const rescheduleSessionValidator = [
  body('startTime').isISO8601().withMessage('A valid startTime is required'),
  body('endTime').isISO8601().withMessage('A valid endTime is required'),
];

module.exports = { createSessionValidator, rescheduleSessionValidator };
