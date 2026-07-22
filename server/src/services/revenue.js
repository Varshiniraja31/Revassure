// Module 1 (Revenue & Business Analytics) + module 6 (Card Brand Mix) +
// the Revenue vs Revenue Potential trend chart.
const pool = require('../db/pool');

async function getTotalRevenue(from, to) {
  const { rows } = await pool.query(
    `SELECT COALESCE(SUM(amount), 0) AS total
     FROM payments
     WHERE payment_status = 'PAYMENT_COMPLETED' AND created_at BETWEEN $1 AND $2`,
    [from, to]
  );
  return Number(rows[0].total);
}

function priorPeriod(from, to) {
  const fromDate = new Date(from);
  const toDate = new Date(to);
  const spanMs = toDate - fromDate;
  return {
    from: new Date(fromDate.getTime() - spanMs).toISOString(),
    to: fromDate.toISOString(),
  };
}

async function getRevenueDelta(from, to) {
  const current = await getTotalRevenue(from, to);
  const prior = priorPeriod(from, to);
  const previous = await getTotalRevenue(prior.from, prior.to);
  const pctChange = previous > 0 ? ((current - previous) / previous) * 100 : null;
  return { current, previous, pctChange };
}

async function getCardBrandMix(from, to) {
  const { rows } = await pool.query(
    `SELECT COALESCE(NULLIF(card_brand, ''), 'OTHER') AS brand,
            COUNT(*) AS txn_count,
            SUM(amount) AS total_amount
     FROM payments
     WHERE payment_status = 'PAYMENT_COMPLETED' AND created_at BETWEEN $1 AND $2
     GROUP BY 1
     ORDER BY total_amount DESC`,
    [from, to]
  );
  return rows.map((r) => ({ brand: r.brand, txnCount: Number(r.txn_count), totalAmount: Number(r.total_amount) }));
}

async function getDailyActualRevenue(from, to) {
  const { rows } = await pool.query(
    `SELECT date_trunc('day', created_at) AS day, SUM(amount) AS total
     FROM payments
     WHERE payment_status = 'PAYMENT_COMPLETED' AND created_at BETWEEN $1 AND $2
     GROUP BY 1
     ORDER BY 1`,
    [from, to]
  );
  return rows.map((r) => ({ day: new Date(r.day).toISOString().slice(0, 10), actual: Number(r.total) }));
}

async function getDailyActivityWeights(from, to) {
  const { rows } = await pool.query(
    `SELECT date_trunc('day', created_at) AS day, COUNT(*) AS cnt
     FROM terminal_events
     WHERE created_at BETWEEN $1 AND $2
     GROUP BY 1`,
    [from, to]
  );
  const map = new Map();
  for (const r of rows) map.set(new Date(r.day).toISOString().slice(0, 10), Number(r.cnt));
  return map;
}

// "Potential" revenue = actual + that day's share of total estimated leakage,
// allocated proportionally to each day's terminal-event activity level (a
// proxy for how busy that day was) rather than an exact per-day recomputation
// of the gap-analysis queries.
async function getRevenueTrend(from, to, totalLeakage) {
  const [actualByDay, weights] = await Promise.all([getDailyActualRevenue(from, to), getDailyActivityWeights(from, to)]);
  const totalWeight = [...weights.values()].reduce((a, b) => a + b, 0) || 1;

  return actualByDay.map((d) => {
    const weight = weights.get(d.day) || 0;
    const potentialExtra = totalLeakage * (weight / totalWeight);
    return { day: d.day, actual: d.actual, potential: Math.round(d.actual + potentialExtra) };
  });
}

module.exports = { getTotalRevenue, getRevenueDelta, getCardBrandMix, getRevenueTrend, getDailyActualRevenue };
