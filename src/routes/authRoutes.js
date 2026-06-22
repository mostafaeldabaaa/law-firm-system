const express = require('express');
const authController = require('../controllers/authController');
const protect = require('../middlewares/protect');
const validate = require('../middlewares/validate');
const auditLog = require('../middlewares/auditLog');
const {
  registerValidator,
  loginValidator,
  updatePasswordValidator,
} = require('../validators/authValidators');

const router = express.Router();

router.post(
  '/register',
  registerValidator,
  validate,
  auditLog('USER_REGISTERED', 'users'),
  authController.register
);

router.post(
  '/login',
  loginValidator,
  validate,
  auditLog('USER_LOGIN', 'users'),
  authController.login
);

router.post('/refresh-token', authController.refreshToken);

// Below this line, all routes require a valid access token
router.use(protect);

router.post('/logout', auditLog('USER_LOGOUT', 'users'), authController.logout);
router.get('/me', authController.getMe);
router.patch(
  '/update-password',
  updatePasswordValidator,
  validate,
  auditLog('PASSWORD_UPDATED', 'users'),
  authController.updatePassword
);

module.exports = router;
