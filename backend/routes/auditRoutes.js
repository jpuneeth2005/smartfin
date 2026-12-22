'use strict';

const express = require('express');
const router = express.Router();
const { ensureAuth } = require('../middleware/auth');
const { getMyAuditLogs } = require('../controllers/auditController');

router.use(ensureAuth);
router.get('/', getMyAuditLogs);

module.exports = router;
