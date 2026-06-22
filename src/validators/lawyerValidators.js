const { body } = require('express-validator');

const createLawyerValidator = [
  body('user').isMongoId().withMessage('A valid user id is required'),
  body('barNumber').trim().notEmpty().withMessage('Bar number is required'),
  body('specialties').optional().isArray().withMessage('Specialties must be an array'),
  body('yearsOfExperience').optional().isInt({ min: 0 }).withMessage('Years of experience must be a non-negative integer'),
  body('hourlyRate').optional().isFloat({ min: 0 }).withMessage('Hourly rate must be a non-negative number'),
];

const updateLawyerValidator = [
  body('specialties').optional().isArray(),
  body('yearsOfExperience').optional().isInt({ min: 0 }),
  body('hourlyRate').optional().isFloat({ min: 0 }),
  body('isAvailable').optional().isBoolean(),
];

module.exports = { createLawyerValidator, updateLawyerValidator };
