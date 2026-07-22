const express = require('express');
const { getRevenueAnalytics } = require('../services/revenueAnalytics');
const { cachedRangeHandler } = require('./dateRange');

const router = express.Router();

router.get('/revenue-analytics', cachedRangeHandler(getRevenueAnalytics));

module.exports = router;
