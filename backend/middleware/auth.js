const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { sendError } = require('../utils/apiResponse');

// Helper: detect API requests by original URL so sub-router stripping
// of the prefix does not fool the check (req.path inside /api/admin is
// just '/ping', not '/api/admin/ping').
const isApiRequest = (req) => req.originalUrl.startsWith('/api');

const extractToken = (req) => {
  const authHeader = req.headers && req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies && req.cookies.token) {
    return req.cookies.token;
  }
  return null;
};

const ensureAuth = async (req, res, next) => {
  const token = extractToken(req);

  if (!token) {
    if (isApiRequest(req)) return sendError(res, 'Unauthorized', 401);
    return res.redirect('/login');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    if (isApiRequest(req)) return sendError(res, 'Unauthorized', 401);
    res.clearCookie('token');
    return res.redirect('/login');
  }

  try {
    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      if (isApiRequest(req)) return sendError(res, 'Unauthorized', 401);
      res.clearCookie('token');
      return res.redirect('/login');
    }

    if (!user.isActive) {
      res.clearCookie('token');
      if (isApiRequest(req)) {
        return sendError(res, 'Account is inactive', 403);
      }
      return res.redirect('/login?error=inactive');
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
};

const ensureGuest = (req, res, next) => {
  const token = extractToken(req);
  if (token) {
    try {
      jwt.verify(token, process.env.JWT_SECRET);
      return res.redirect('/dashboard');
    } catch {
      // Invalid/expired token — allow guest access
    }
  }
  return next();
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      if (isApiRequest(req)) return sendError(res, 'Forbidden', 403);
      const err = new Error('Forbidden - Access denied');
      err.status = 403;
      return next(err);
    }
    return next();
  };
};

module.exports = { ensureAuth, ensureGuest, authorize };
