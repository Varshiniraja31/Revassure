const express = require('express');
const { getTerminalRiskList } = require('../services/terminalRiskList');
const { cachedRangeHandler } = require('./dateRange');

const router = express.Router();

router.get('/terminal-risk', cachedRangeHandler(getTerminalRiskList));

module.exports = router;
