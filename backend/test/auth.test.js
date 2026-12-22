'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { register, login, logout, getMe } = require('../controllers/authController');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key-123456';

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    cookies: {},
    clearedCookies: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    cookie(name, value, options) {
      this.cookies[name] = { value, options };
      return this;
    },
    clearCookie(name, options) {
      this.clearedCookies[name] = options || {};
      return this;
    },
  };
}

function restoreAfter(testContext, originals) {
  testContext.after(() => {
    for (const [object, key, value] of originals) {
      object[key] = value;
    }
  });
}

test('registration sets an httpOnly JWT cookie and returns user + token', async (t) => {
  const originals = [
    [User, 'findOne', User.findOne],
    [User, 'create', User.create],
    [AuditLog, 'create', AuditLog.create],
  ];
  restoreAfter(t, originals);

  const user = {
    _id: 'registered-user',
    name: 'New User',
    email: 'new@example.com',
    role: 'user',
  };
  User.findOne = async () => null;
  User.create = async () => user;
  AuditLog.create = async () => ({});

  const req = {
    body: { name: user.name, email: user.email, password: 'password123' },
  };
  const res = createResponse();

  await register(req, res, (error) => {
    throw error;
  });

  assert.equal(res.statusCode, 201);
  assert.equal(res.body.data.user._id, user._id);
  assert.ok(res.body.data.token);
  assert.equal(res.cookies.token.value, res.body.data.token);
  assert.equal(res.cookies.token.options.httpOnly, true);

  const decoded = jwt.verify(res.body.data.token, process.env.JWT_SECRET);
  assert.equal(decoded.id, user._id);
  assert.equal(decoded.role, user.role);
});

test('login sets an httpOnly JWT cookie and returns user + token', async (t) => {
  const originals = [
    [User, 'findOne', User.findOne],
    [User, 'updateOne', User.updateOne],
    [bcrypt, 'compare', bcrypt.compare],
    [AuditLog, 'create', AuditLog.create],
  ];
  restoreAfter(t, originals);

  const user = {
    _id: 'existing-user',
    name: 'Existing User',
    email: 'user@example.com',
    role: 'user',
    isActive: true,
    password: 'hashed-password',
  };
  User.findOne = () => ({ select: async () => user });
  User.updateOne = async () => ({ acknowledged: true });
  bcrypt.compare = async () => true;
  AuditLog.create = async () => ({});

  const req = {
    body: { email: user.email, password: 'password123' },
  };
  const res = createResponse();

  await login(req, res, (error) => {
    throw error;
  });

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.user._id, user._id);
  assert.ok(res.body.data.token);
  assert.equal(res.cookies.token.value, res.body.data.token);
  assert.equal(res.cookies.token.options.httpOnly, true);

  const decoded = jwt.verify(res.body.data.token, process.env.JWT_SECRET);
  assert.equal(decoded.id, user._id);
});

test('logout clears the token cookie and returns success', async (t) => {
  const originals = [[AuditLog, 'create', AuditLog.create]];
  restoreAfter(t, originals);
  AuditLog.create = async () => ({});

  const req = { cookies: {} };
  const res = createResponse();

  await logout(req, res, (error) => {
    throw error;
  });

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.ok('token' in res.clearedCookies);
});

test('getMe returns req.user', async () => {
  const user = { _id: 'u1', name: 'Test', email: 'test@example.com', role: 'user' };
  const req = { user };
  const res = createResponse();

  await getMe(req, res, (error) => {
    throw error;
  });

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.data.user, user);
});
