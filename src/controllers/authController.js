const { User } = require('../models/User');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');
const sendResponse = require('../utils/sendResponse');
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} = require('../services/authService');

/**
 * POST /api/v1/auth/register
 * Public self-registration creates a 'client' by default.
 * Staff accounts (lawyer, secretary, branch_manager, super_admin) should
 * be created via the protected /api/v1/users endpoint by an admin,
 * not through this open endpoint — prevents privilege escalation at signup.
 */
const register = catchAsync(async (req, res, next) => {
  const { firstName, lastName, email, password, phone } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    return next(new AppError('An account with this email already exists.', 409));
  }

  const user = await User.create({
    firstName,
    lastName,
    email,
    password,
    phone,
    role: 'client', // force-ignore any role sent by the client on public signup
  });

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  user.refreshTokens.push({ token: refreshToken, userAgent: req.headers['user-agent'], ip: req.ip });
  await user.save({ validateBeforeSave: false });

  sendResponse(res, 201, {
    message: 'Account created successfully.',
    data: { user: user.toSafeObject(), accessToken, refreshToken },
  });
});

/**
 * POST /api/v1/auth/login
 */
const login = catchAsync(async (req, res, next) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password');

  if (!user || !(await user.comparePassword(password))) {
    return next(new AppError('Incorrect email or password.', 401));
  }

  if (!user.isActive) {
    return next(new AppError('This account has been deactivated. Contact an administrator.', 403));
  }

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  user.refreshTokens.push({ token: refreshToken, userAgent: req.headers['user-agent'], ip: req.ip });
  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  sendResponse(res, 200, {
    message: 'Logged in successfully.',
    data: { user: user.toSafeObject(), accessToken, refreshToken },
  });
});

/**
 * POST /api/v1/auth/refresh-token
 * Exchanges a valid, still-recognized refresh token for a new access token.
 */
const refreshToken = catchAsync(async (req, res, next) => {
  const { refreshToken: token } = req.body;
  if (!token) return next(new AppError('Refresh token is required.', 400));

  let decoded;
  try {
    decoded = verifyRefreshToken(token);
  } catch (err) {
    return next(new AppError('Invalid or expired refresh token. Please log in again.', 401));
  }

  const user = await User.findById(decoded.id);
  if (!user) return next(new AppError('User no longer exists.', 401));

  const tokenExists = user.refreshTokens.some((rt) => rt.token === token);
  if (!tokenExists) {
    return next(new AppError('Refresh token has been revoked. Please log in again.', 401));
  }

  const newAccessToken = signAccessToken(user);

  sendResponse(res, 200, {
    message: 'Token refreshed successfully.',
    data: { accessToken: newAccessToken },
  });
});

/**
 * POST /api/v1/auth/logout
 * Revokes the specific refresh token used by this device/session,
 * rather than wiping all sessions (so other devices stay logged in).
 */
const logout = catchAsync(async (req, res, next) => {
  const { refreshToken: token } = req.body;

  if (token) {
    await User.findByIdAndUpdate(req.user._id, {
      $pull: { refreshTokens: { token } },
    });
  }

  sendResponse(res, 200, { message: 'Logged out successfully.' });
});

/**
 * GET /api/v1/auth/me
 */
const getMe = catchAsync(async (req, res) => {
  sendResponse(res, 200, { data: { user: req.user.toSafeObject() } });
});

/**
 * PATCH /api/v1/auth/update-password
 */
const updatePassword = catchAsync(async (req, res, next) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+password');

  if (!(await user.comparePassword(currentPassword))) {
    return next(new AppError('Current password is incorrect.', 401));
  }

  user.password = newPassword;
  user.refreshTokens = []; // revoke all existing sessions on password change
  await user.save();

  const accessToken = signAccessToken(user);
  const newRefreshToken = signRefreshToken(user);
  user.refreshTokens.push({ token: newRefreshToken, userAgent: req.headers['user-agent'], ip: req.ip });
  await user.save({ validateBeforeSave: false });

  sendResponse(res, 200, {
    message: 'Password updated successfully. All other sessions were logged out.',
    data: { accessToken, refreshToken: newRefreshToken },
  });
});

module.exports = { register, login, refreshToken, logout, getMe, updatePassword };
