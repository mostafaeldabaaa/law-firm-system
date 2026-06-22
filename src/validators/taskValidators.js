const { body } = require('express-validator');

const createTaskValidator = [
  body('title').trim().notEmpty().withMessage('Task title is required'),
  body('assignedTo').isMongoId().withMessage('A valid assignedTo user id is required'),
  body('dueDate').isISO8601().withMessage('A valid dueDate is required'),
  body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']),
  body('case').optional().isMongoId(),
];

const updateTaskStatusValidator = [
  body('status')
    .isIn(['pending', 'in_progress', 'completed', 'overdue', 'cancelled'])
    .withMessage('Invalid status value'),
];

const addCommentValidator = [
  body('text').trim().notEmpty().withMessage('Comment text is required'),
];

module.exports = { createTaskValidator, updateTaskStatusValidator, addCommentValidator };
