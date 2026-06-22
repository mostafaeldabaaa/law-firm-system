const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const apiRoutes = require('./routes');
const AppError = require('./utils/AppError');
const globalErrorHandler = require('./middlewares/errorHandler');
const logger = require('./utils/logger');

const app = express();

// --- Security middlewares ---
app.use(helmet());
app.use(cors());

// --- Rate limiting (applied to the whole API) ---
const limiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX) || 200,
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', limiter);

// --- Stricter limiter specifically for auth endpoints to slow brute force ---
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many authentication attempts. Please try again in 15 minutes.',
});
app.use('/api/v1/auth/login', authLimiter);
app.use('/api/v1/auth/register', authLimiter);

// --- Body parsing & compression ---
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(compression());

// --- HTTP request logging ---
if (process.env.NODE_ENV !== 'test') {
  app.use(
    morgan('combined', {
      stream: { write: (message) => logger.http ? logger.http(message.trim()) : logger.info(message.trim()) },
    })
  );
}

// --- Health check (used by load balancers / uptime monitors) ---
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// --- API routes ---
app.use('/api/v1', apiRoutes);

// --- 404 handler for unmatched routes ---
app.all('*', (req, res, next) => {
  next(new AppError(`Cannot find ${req.originalUrl} on this server.`, 404));
});

// --- Global error handler (must be last) ---
app.use(globalErrorHandler);

module.exports = app;
