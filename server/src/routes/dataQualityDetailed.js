const express = require('express');
const { getDataQualityDetailed } = require('../services/dataQualityDetailed');
const { cachedRangeHandler } = require('./dateRange');

const router = express.Router();

router.get('/data-quality', cachedRangeHandler(getDataQualityDetailed));

module.exports = router;
