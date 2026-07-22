const express = require('express');
const { getCardBrands } = require('../services/cardBrands');
const { cachedRangeHandler } = require('./dateRange');

const router = express.Router();

router.get('/card-brands', cachedRangeHandler(getCardBrands));

module.exports = router;
