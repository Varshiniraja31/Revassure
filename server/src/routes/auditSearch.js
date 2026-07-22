const express = require('express');
const { searchAudit } = require('../services/auditSearch');
const { DEFAULT_FROM, DEFAULT_TO } = require('./dateRange');

const router = express.Router();

router.get('/audit-search', async (req, res) => {
  try {
    const from = req.query.from ? new Date(req.query.from).toISOString() : DEFAULT_FROM;
    const to = req.query.to ? new Date(req.query.to).toISOString() : DEFAULT_TO;
    const data = await searchAudit({ from, to, q: req.query.q, status: req.query.status });
    res.set('Cache-Control', 'no-store');
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to search', message: err.message });
  }
});

module.exports = router;
