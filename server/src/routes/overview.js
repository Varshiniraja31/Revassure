const express = require('express');
const { getOverview } = require('../services/overview');
const { cachedRangeHandler } = require('./dateRange');

const router = express.Router();

router.get('/overview', cachedRangeHandler(getOverview));

module.exports = router;
