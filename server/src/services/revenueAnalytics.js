// Revenue Analytics page — reuses module 1's core revenue queries and adds
// hour-of-day and per-terminal breakdowns.
//
// The mockup's "Revenue by Merchant" panel doesn't map onto this dataset —
// there is exactly one merchant_id across the whole export (this is a single
// merchant's terminal fleet, not a multi-vendor marketplace). The 931
// terminal_ids are the only entity with real variety, so this becomes
// "Revenue by Terminal" (top terminals by completed revenue) instead.
const pool = require('../db/pool');
const { getTotalRevenue, getRevenueDelta, getDailyActualRevenue } = require('./revenue');

async function getCompletedCount(from, to) {
  const { rows } = await pool.query(
    `SELECT COUNT(*) AS cnt FROM payments WHERE payment_status = 'PAYMENT_COMPLETED' AND created_at BETWEEN $1 AND $2`,
    [from, to]
  );
  return Number(rows[0].cnt);
}

async function getRevenueByHour(from, to) {
  const { rows } = await pool.query(
    `SELECT EXTRACT(HOUR FROM created_at) AS hour, SUM(amount) AS total
     FROM payments
     WHERE payment_status = 'PAYMENT_COMPLETED' AND created_at BETWEEN $1 AND $2
     GROUP BY 1`,
    [from, to]
  );
  const byHour = new Map(rows.map((r) => [Number(r.hour), Number(r.total)]));
  return Array.from({ length: 24 }, (_, hour) => ({ hour, total: byHour.get(hour) || 0 }));
}

async function getRevenueByTerminal(from, to, limit = 8) {
  const { rows } = await pool.query(
    `SELECT o.terminal_id, SUM(p.amount) AS total
     FROM payments p
     JOIN orders o ON o.order_id = p.order_id
     WHERE p.payment_status = 'PAYMENT_COMPLETED' AND p.created_at BETWEEN $1 AND $2 AND o.terminal_id IS NOT NULL
     GROUP BY 1
     ORDER BY total DESC
     LIMIT $3`,
    [from, to, limit]
  );
  return rows.map((r) => ({ terminalId: r.terminal_id, total: Number(r.total) }));
}

function formatHourLabel(hour) {
  const period = hour < 12 ? 'AM' : 'PM';
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour}:00 ${period}`;
}

async function getRevenueAnalytics(from, to) {
  const [totalRevenue, revenueDelta, completedCount, revenueTrend, revenueByHour, revenueByTerminal] = await Promise.all([
    getTotalRevenue(from, to),
    getRevenueDelta(from, to),
    getCompletedCount(from, to),
    getDailyActualRevenue(from, to),
    getRevenueByHour(from, to),
    getRevenueByTerminal(from, to),
  ]);

  const avgOrderValue = completedCount > 0 ? totalRevenue / completedCount : 0;
  const peakHourEntry = revenueByHour.reduce((max, h) => (h.total > max.total ? h : max), revenueByHour[0]);

  return {
    range: { from, to },
    kpis: {
      totalRevenue,
      totalRevenuePctChange: revenueDelta.pctChange,
      avgOrderValue,
      avgOrderValuePctChange: null,
      peakHour: formatHourLabel(peakHourEntry.hour),
      peakHourRevenue: peakHourEntry.total,
      revenueGrowthPct: revenueDelta.pctChange,
    },
    revenueTrend,
    revenueByHour: revenueByHour.map((h) => ({ ...h, label: formatHourLabel(h.hour) })),
    revenueByTerminal,
    meta: { completedCount },
  };
}

module.exports = { getRevenueAnalytics };
