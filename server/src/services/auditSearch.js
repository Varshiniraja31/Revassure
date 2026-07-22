// Transaction Audit & Dispute Resolution (module 7) — a real search over
// orders, not a precomputed detection module like the other pages.
//
// The mockup's "Merchant" column is dropped: this dataset has exactly one
// merchant_id, so a "Merchant" column would show the same constant value on
// every row — no real information to search or display. "Status" is the
// actual order_status, grouped into the mockup's three buckets rather than
// invented: PAYMENT_COMPLETED -> Resolved, PAYMENT_CANCELLED -> Flagged
// (the case actually worth a dispute lookup), PENDING/PAYMENT_PROCESSED ->
// Pending.
const pool = require('../db/pool');

const STATUS_GROUPS = {
  Resolved: ['PAYMENT_COMPLETED'],
  Flagged: ['PAYMENT_CANCELLED'],
  Pending: ['PENDING', 'PAYMENT_PROCESSED'],
};

function statusLabel(orderStatus) {
  for (const [label, statuses] of Object.entries(STATUS_GROUPS)) {
    if (statuses.includes(orderStatus)) return label;
  }
  return 'Pending';
}

async function searchAudit({ from, to, q, status }) {
  const conditions = ['created_at BETWEEN $1 AND $2'];
  const params = [from, to];

  if (q && q.trim()) {
    params.push(`%${q.trim()}%`);
    const idx = params.length;
    conditions.push(
      `(order_id ILIKE $${idx} OR terminal_id ILIKE $${idx} OR CAST(total_amount AS TEXT) ILIKE $${idx} OR CAST(total_amount / 100 AS TEXT) ILIKE $${idx})`
    );
  }

  if (status && status !== 'all' && STATUS_GROUPS[status]) {
    params.push(STATUS_GROUPS[status]);
    conditions.push(`order_status = ANY($${params.length})`);
  }

  const { rows } = await pool.query(
    `SELECT order_id, terminal_id, total_amount, created_at, order_status
     FROM orders
     WHERE ${conditions.join(' AND ')}
     ORDER BY created_at DESC
     LIMIT 100`,
    params
  );

  return {
    results: rows.map((r) => ({
      orderId: r.order_id,
      terminalId: r.terminal_id,
      amount: Number(r.total_amount),
      createdAt: r.created_at,
      orderStatus: r.order_status,
      status: statusLabel(r.order_status),
    })),
    truncated: rows.length === 100,
  };
}

module.exports = { searchAudit };
