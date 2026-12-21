'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { updateUserStatus, getUsers } = require('../controllers/adminController');
const { ensureAuth, authorize } = require('../middleware/auth');
const { safeMetadata } = require('../utils/auditLogger');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key-123456';

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    clearedCookies: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    clearCookie(name, options) {
      this.clearedCookies[name] = options || {};
      return this;
    },
  };
}

test('ensureAuth rejects missing JWT with 401 for /api routes', async () => {
  const req = {
    originalUrl: '/api/dashboard',
    headers: {},
    cookies: {},
  };
  const res = createResponse();

  await ensureAuth(req, res, (error) => {
    if (error) throw error;
  });

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.message, 'Unauthorized');
});

test('ensureAuth accepts Bearer token and attaches req.user', async (t) => {
  const originalFindById = User.findById;
  t.after(() => {
    User.findById = originalFindById;
  });

  const userId = new mongoose.Types.ObjectId();
  const mockUser = { _id: userId, isActive: true, role: 'user', email: 'u@example.com' };
  User.findById = () => ({ select: async () => mockUser });

  const token = jwt.sign({ id: userId.toString(), role: 'user' }, process.env.JWT_SECRET);
  const req = {
    originalUrl: '/api/auth/me',
    headers: { authorization: `Bearer ${token}` },
    cookies: {},
  };
  const res = createResponse();
  let nextCalled = false;

  await ensureAuth(req, res, (error) => {
    if (error) throw error;
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.deepEqual(req.user, mockUser);
});

test('deactivated users cannot continue through ensureAuth', async (t) => {
  const originalFindById = User.findById;
  t.after(() => {
    User.findById = originalFindById;
  });
  User.findById = () => ({ select: async () => ({ isActive: false, role: 'user' }) });

  const userId = new mongoose.Types.ObjectId();
  const token = jwt.sign({ id: userId.toString(), role: 'user' }, process.env.JWT_SECRET);
  const req = {
    originalUrl: '/api/dashboard',
    headers: {},
    cookies: { token },
  };
  const res = createResponse();

  await ensureAuth(req, res, (error) => {
    if (error) throw error;
  });

  assert.ok('token' in res.clearedCookies);
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.message, 'Account is inactive');
});

test('authorize returns 403 for insufficient role on /api routes', () => {
  const req = {
    originalUrl: '/api/admin/stats',
    user: { role: 'user' },
  };
  const res = createResponse();

  authorize('admin')(req, res, (error) => {
    if (error) throw error;
  });

  assert.equal(res.statusCode, 403);
  assert.equal(res.body.message, 'Forbidden');
});

test('admin cannot deactivate their own account', async () => {
  const adminId = new mongoose.Types.ObjectId();
  const req = {
    params: { id: adminId.toString() },
    body: { isActive: false },
    user: { _id: adminId },
  };
  const res = createResponse();

  await updateUserStatus(req, res, (error) => {
    throw error;
  });

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.message, 'An admin cannot deactivate themselves');
});

test('admin status update returns 404 for an unknown account', async (t) => {
  const originalFindById = User.findById;
  t.after(() => {
    User.findById = originalFindById;
  });
  User.findById = () => ({ select: async () => null });

  const req = {
    params: { id: new mongoose.Types.ObjectId().toString() },
    body: { isActive: true },
    user: { _id: new mongoose.Types.ObjectId() },
  };
  const res = createResponse();

  await updateUserStatus(req, res, (error) => {
    throw error;
  });

  assert.equal(res.statusCode, 404);
  assert.equal(res.body.message, 'User not found');
});

test('admin user search escapes regex input and excludes passwords', async (t) => {
  const originalCountDocuments = User.countDocuments;
  const originalFind = User.find;
  t.after(() => {
    User.countDocuments = originalCountDocuments;
    User.find = originalFind;
  });

  let observedFilter;
  let selectedFields;
  User.countDocuments = async (filter) => {
    observedFilter = filter;
    return 0;
  };
  User.find = (filter) => {
    observedFilter = filter;
    return {
      select(fields) {
        selectedFields = fields;
        return this;
      },
      sort() {
        return this;
      },
      skip() {
        return this;
      },
      limit() {
        return this;
      },
      lean: async () => [],
    };
  };

  const req = { query: { search: 'name+test', page: '2', limit: '10' } };
  const res = createResponse();
  await getUsers(req, res, (error) => {
    throw error;
  });

  assert.equal(observedFilter.$or[0].name.$regex, 'name\\+test');
  assert.equal(selectedFields, '-password');
  assert.equal(res.body.data.pagination.page, 2);
});

test('audit metadata removes passwords, tokens, cookies and session ids', () => {
  const safe = safeMetadata({
    password: 'secret',
    confirmPassword: 'secret',
    csrfToken: 'token',
    token: 'token',
    cookie: 'cookie',
    sessionId: 'session',
    amount: 125,
  });

  assert.deepEqual(safe, { amount: 125 });
});
