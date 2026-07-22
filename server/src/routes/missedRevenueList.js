const express = require('express');
const { getMissedRevenueList } = require('../services/missedRevenueList');
const { cachedRangeHandler } = require('./dateRange');

const router = express.Router();

router.get('/missed-revenue', cachedRangeHandler(getMissedRevenueList));

module.exports = router;
