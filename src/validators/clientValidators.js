const { body } = require('express-validator');

const createClientValidator = [
  body('fullName').trim().notEmpty().withMessage('Client full name is required'),
  body('type').optional().isIn(['individual', 'company']).withMessage('Type must be individual or company'),
  body('email').optional().isEmail().withMessage('A valid email is required'),
  body('assignedLawyer').optional().isMongoId().withMessage('assignedLawyer must be a valid id'),
];

const updateClientValidator = [
  body('fullName').optional().trim().notEmpty(),
  body('email').optional().isEmail(),
  body('assignedLawyer').optional().isMongoId(),
  body('isActive').optional().isBoolean(),
];

module.exports = { createClientValidator, updateClientValidator };
