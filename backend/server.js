'use strict';

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
require('express-async-errors');
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const mongoSanitize = require('express-mongo-sanitize');
const expressLayouts = require('express-ejs-layouts');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const connectDB = require('./config/db');
const { apiLimiter } = require('./middleware/security');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const User = require('./models/User');
const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const budgetRoutes = require('./routes/budgetRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const auditRoutes = require('./routes/auditRoutes');
const recurringRoutes = require('./routes/recurringRoutes');
const aiRoutes = require('./routes/aiRoutes');
const pageRoutes = require('./routes/pageRoutes');
const { startRecurringCron } = require('./utils/cron');

if (process.env.NODE_ENV === 'production') {
  const required = ['MONGODB_URI', 'JWT_SECRET'];
  const missing = required.filter((name) => !process.env[name]);
  if (missing.length) {
    console.error('Production startup rejected: required environment configuration is missing');
    process.exit(1);
  }
}

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is missing in environment configuration');
  process.exit(1);
}

const app = express();

// Disable x-powered-by
app.disable('x-powered-by');

// Trust proxy in production so secure cookies work properly behind Render/reverse proxies
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// CORS configuration with credentials support
const allowedOrigins = [
  ...(process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',') : []),
  'http://localhost:3000',
  'http://localhost:5173',
]
  .map((o) => o.trim().replace(/^["']|["']$/g, '').replace(/\/+$/, ''))
  .filter(Boolean);

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin.replace(/\/+$/, ''))) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// Security: Helmet with CSP allowing required CDNs and data: images
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          'https://code.jquery.com',
          'https://cdn.jsdelivr.net',
          'https://cdn.tailwindcss.com',
        ],
        styleSrc: [
          "'self'",
          'https://cdn.jsdelivr.net',
          'https://fonts.googleapis.com',
          // Inline style attributes remain in existing EJS views.
          "'unsafe-inline'",
        ],
        fontSrc: [
          "'self'",
          'https://fonts.gstatic.com',
          'https://cdn.jsdelivr.net',
        ],
        imgSrc: [
          "'self'",
          'data:',
        ],
        connectSrc: ["'self'", ...allowedOrigins],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
      },
    },
  })
);

app.use(compression());
app.use(morgan('dev'));

// Body parsing & cookies
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(cookieParser());

// Static files & SPA client serving
const clientDistPath = path.join(__dirname, '..', 'frontend', 'dist');
const clientIndexPath = path.join(clientDistPath, 'index.html');
const hasBuiltClient = fs.existsSync(clientIndexPath);

if (hasBuiltClient) {
  app.use(express.static(clientDistPath));
}
app.use(express.static(path.join(__dirname, 'public')));

// Mongo sanitize
app.use(mongoSanitize());

// View engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(expressLayouts);
app.set('layout', 'layouts/main');

// Populate res.locals.currentUser for EJS views when a valid JWT cookie is present
app.use(async (req, res, next) => {
  res.locals.currentUser = null;
  const token = req.cookies && req.cookies.token;
  if (!token) return next();

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');
    if (user && user.isActive) {
      res.locals.currentUser = user;
    }
  } catch {
    // Invalid or expired token; leave currentUser as null
  }
  return next();
});

// Health check
app.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

// General rate limiter for all /api endpoints (300 requests per 15 min)
app.use('/api', apiLimiter);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/budgets', budgetRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/audit-logs', auditRoutes);
app.use('/api/recurring', recurringRoutes);
app.use('/api/ai', aiRoutes);

if (hasBuiltClient) {
  app.get('*', (req, res, next) => {
    if (req.originalUrl.startsWith('/api')) return next();
    return res.sendFile(clientIndexPath);
  });
} else {
  app.use('/', pageRoutes);
}

// Error handling
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 3000;

if (require.main === module) {
  connectDB().then(() => {
    startRecurringCron();
    app.listen(PORT, () => {
      console.log(`SmartFin server running on port ${PORT} in ${process.env.NODE_ENV || 'development'} mode`);
    });
  });
}

module.exports = app;
