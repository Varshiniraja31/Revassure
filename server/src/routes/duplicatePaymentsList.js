const express = require('express');
const { getDuplicatePaymentsList } = require('../services/duplicatePaymentsList');
const { cachedRangeHandler } = require('./dateRange');

const router = express.Router();

router.get('/duplicate-payments', cachedRangeHandler(getDuplicatePaymentsList));

module.exports = router;
