const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const User = require('../models/User');
const { ROLES } = require('../config/constants');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { recordAudit } = require('../utils/auditLogger');
const { logAudit } = require('../utils/audit');

const isProduction = () => process.env.NODE_ENV === 'production';

const getCookieOptions = () => ({
  httpOnly: true,
  sameSite: isProduction() && process.env.CLIENT_URL ? 'none' : 'lax',
  secure: isProduction(),
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

const signToken = (user) => {
  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
};

/**
 * POST /api/auth/register
 * Body already validated by express-validator middleware.
 */
const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    return sendError(res, 'Email already registered', 409);
  }

  const user = await User.create({
    name,
    email,
    password,
    role: ROLES.USER,
  });

  const token = signToken(user);
  res.cookie('token', token, getCookieOptions());

  recordAudit({
    actor: user._id,
    actorEmail: user.email,
    action: 'user.registered',
    targetType: 'user',
    targetId: user._id,
  });

  return sendSuccess(
    res,
    {
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      token,
    },
    'Registration successful',
    201
  );
});

/**
 * POST /api/auth/login
 * Body already validated by express-validator middleware.
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password');

  if (!user) {
    return sendError(res, 'Invalid email or password', 401);
  }

  const passwordMatch = await bcrypt.compare(password, user.password);
  if (!passwordMatch) {
    return sendError(res, 'Invalid email or password', 401);
  }

  if (!user.isActive) {
    return sendError(res, 'Account is deactivated', 403);
  }

  const token = signToken(user);
  res.cookie('token', token, getCookieOptions());

  recordAudit({
    actor: user._id,
    actorEmail: user.email,
    action: 'user.login',
    targetType: 'session',
  });
  logAudit({
    userId: user._id,
    actorEmail: user.email,
    action: 'LOGIN',
    entityType: 'User',
    entityId: user._id,
    ip: req.ip,
  });

  // Non-blocking last-login timestamp update
  User.updateOne({ _id: user._id }, { lastLoginAt: new Date() }).catch(
    () => console.error('Failed to update lastLoginAt')
  );

  return sendSuccess(
    res,
    {
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      token,
    },
    'Login successful'
  );
});

/**
 * POST /api/auth/logout
 */
const logout = asyncHandler(async (req, res) => {
  let actor = req.user ? req.user._id : null;
  let actorEmail = req.user ? req.user.email : null;

  if (!actor && req.cookies && req.cookies.token) {
    try {
      const decoded = jwt.verify(req.cookies.token, process.env.JWT_SECRET);
      actor = decoded.id || null;
    } catch {
      // Ignore expired/invalid token on logout
    }
  }

  const { maxAge: _maxAge, ...clearOptions } = getCookieOptions();
  res.clearCookie('token', clearOptions);

  recordAudit({
    actor,
    actorEmail,
    action: 'user.logout',
    targetType: 'session',
  });

  return sendSuccess(res, {}, 'Logged out successfully');
});

/**
 * GET /api/auth/me  (requires ensureAuth)
 */
const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, { user: req.user }, 'User retrieved');
});

module.exports = { register, login, logout, getMe };
