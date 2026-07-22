const express = require('express');
const { getTerminalFailures } = require('../services/terminalFailures');
const { cachedRangeHandler } = require('./dateRange');

const router = express.Router();

router.get('/terminal-failures', cachedRangeHandler(getTerminalFailures));

module.exports = router;
