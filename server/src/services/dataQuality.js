// Module 8 (Data Quality Assessment) — checks missing fields, invalid amounts,
// out-of-range status enums, and order/payment status agreement (schema mismatches),
// then reports a % score both overall and per day (Quality Trend).
const pool = require('../db/pool');

const ORDER_STATUSES = ['PAYMENT_COMPLETED', 'PAYMENT_CANCELLED', 'PENDING', 'PAYMENT_PROCESSED'];
const PAYMENT_STATUSES = [
  'PAYMENT_INITIATED',
  'PAYMENT_PROCESSING',
  'PAYMENT_PROCESSED',
  'PAYMENT_COMPLETED',
  'PAYMENT_CANCELLED',
  'PAYMENT_FAILED',
];

async function getDataQuality(from, to) {
  const { rows: orderDaily } = await pool.query(
    `SELECT date_trunc('day', created_at) AS day,
            COUNT(*) AS total,
            COUNT(*) FILTER (
              WHERE merchant_id IS NOT NULL AND terminal_id IS NOT NULL
                AND total_amount > 0 AND order_status = ANY($3)
            ) AS good,
            COUNT(*) FILTER (WHERE order_status = 'PAYMENT_COMPLETED') AS completed
     FROM orders
     WHERE created_at BETWEEN $1 AND $2
     GROUP BY 1`,
    [from, to, ORDER_STATUSES]
  );

  const { rows: paymentDaily } = await pool.query(
    `SELECT date_trunc('day', created_at) AS day,
            COUNT(*) AS total,
            COUNT(*) FILTER (
              WHERE merchant_id IS NOT NULL AND amount > 0 AND payment_status = ANY($3)
            ) AS good
     FROM payments
     WHERE created_at BETWEEN $1 AND $2
     GROUP BY 1`,
    [from, to, PAYMENT_STATUSES]
  );

  const { rows: orphanDaily } = await pool.query(
    `SELECT date_trunc('day', o.created_at) AS day, COUNT(*) AS orphan_count
     FROM orders o
     WHERE o.order_status = 'PAYMENT_COMPLETED' AND o.created_at BETWEEN $1 AND $2
       AND NOT EXISTS (
         SELECT 1 FROM payments p WHERE p.order_id = o.order_id AND p.payment_status = 'PAYMENT_COMPLETED'
       )
     GROUP BY 1`,
    [from, to]
  );

  const { rows: missingMerchantRows } = await pool.query(
    `SELECT
       (SELECT COUNT(*) FROM orders WHERE created_at BETWEEN $1 AND $2 AND merchant_id IS NULL) AS orders_missing_merchant,
       (SELECT COUNT(*) FROM payments WHERE created_at BETWEEN $1 AND $2 AND merchant_id IS NULL) AS payments_missing_merchant`,
    [from, to]
  );

  const dayKey = (d) => new Date(d).toISOString().slice(0, 10);
  const days = new Map();
  const ensure = (day) => {
    const k = dayKey(day);
    if (!days.has(k)) {
      days.set(k, { day: k, orderTotal: 0, orderGood: 0, completedOrders: 0, paymentTotal: 0, paymentGood: 0, orphanCount: 0 });
    }
    return days.get(k);
  };

  for (const r of orderDaily) {
    const d = ensure(r.day);
    d.orderTotal = Number(r.total);
    d.orderGood = Number(r.good);
    d.completedOrders = Number(r.completed);
  }
  for (const r of paymentDaily) {
    const d = ensure(r.day);
    d.paymentTotal = Number(r.total);
    d.paymentGood = Number(r.good);
  }
  for (const r of orphanDaily) {
    ensure(r.day).orphanCount = Number(r.orphan_count);
  }

  const trend = [...days.values()]
    .sort((a, b) => (a.day < b.day ? -1 : 1))
    .map((d) => {
      const totalRows = d.orderTotal + d.paymentTotal;
      const goodRows = d.orderGood + d.paymentGood;
      const baseScore = totalRows > 0 ? goodRows / totalRows : 1;
      const orphanRatio = d.completedOrders > 0 ? d.orphanCount / d.completedOrders : 0;
      const score = Math.max(0, baseScore * (1 - orphanRatio)) * 100;
      return { day: d.day, score: Math.round(score * 10) / 10 };
    });

  const totals = [...days.values()].reduce(
    (acc, d) => ({
      orderTotal: acc.orderTotal + d.orderTotal,
      orderGood: acc.orderGood + d.orderGood,
      completedOrders: acc.completedOrders + d.completedOrders,
      paymentTotal: acc.paymentTotal + d.paymentTotal,
      paymentGood: acc.paymentGood + d.paymentGood,
      orphanCount: acc.orphanCount + d.orphanCount,
    }),
    { orderTotal: 0, orderGood: 0, completedOrders: 0, paymentTotal: 0, paymentGood: 0, orphanCount: 0 }
  );

  const totalRows = totals.orderTotal + totals.paymentTotal;
  const goodRows = totals.orderGood + totals.paymentGood;
  const baseScore = totalRows > 0 ? goodRows / totalRows : 1;
  const orphanRatio = totals.completedOrders > 0 ? totals.orphanCount / totals.completedOrders : 0;
  const overallScore = Math.max(0, baseScore * (1 - orphanRatio)) * 100;

  const missingMerchantCount =
    Number(missingMerchantRows[0]?.orders_missing_merchant || 0) + Number(missingMerchantRows[0]?.payments_missing_merchant || 0);

  return {
    overallScore: Math.round(overallScore * 10) / 10,
    trend,
    orphanCompletedOrders: totals.orphanCount,
    missingMerchantCount,
    totalRowsChecked: totalRows,
  };
}

module.exports = { getDataQuality, ORDER_STATUSES, PAYMENT_STATUSES };
