// Duplicate Payments page — same card-fingerprint matching as the Overview
// KPI (see duplicatePayments.js), but grouped into duplicate *clusters*
// (gaps-and-islands: a new group starts whenever the amount changes or the
// gap since the previous same-card charge exceeds the window) instead of
// raw adjacent pairs, so a customer charged 3 times shows as one row with
// dup_count=3 instead of two overlapping pair-rows.
//
// STATUS is derived from real fields, not invented: a group is "Resolved" if
// any of its charges was later voided/refunded (payments.voided), otherwise
// "Flagged" (high confidence) or "Pending" (lower confidence). CONFIDENCE is
// derived from how tight the group's time span is — an accidental double-tap
// happens in seconds; a span nearer the 5-minute window boundary is weaker
// evidence of a true duplicate vs. coincidence.
const pool = require('../db/pool');

const WINDOW_SECONDS = 300;

async function getDuplicatePaymentsList(from, to) {
  const { rows } = await pool.query(
    `WITH completed AS (
       SELECT DISTINCT ON (p.order_id)
         p.order_id, p.payment_id, p.amount, o.terminal_id, p.created_at, p.card_brand, p.voided
       FROM payments p
       JOIN orders o ON o.order_id = p.order_id
       WHERE p.payment_status = 'PAYMENT_COMPLETED' AND p.created_at BETWEEN $1 AND $2
         AND o.terminal_id IS NOT NULL AND p.payment_id IS NOT NULL
       ORDER BY p.order_id, p.created_at ASC
     ), fingerprints AS (
       SELECT DISTINCT ON (transaction_id) transaction_id, card_fingerprint
       FROM terminal_events
       WHERE card_fingerprint IS NOT NULL
     ), with_card AS (
       SELECT c.terminal_id, c.amount, c.order_id, c.created_at, c.card_brand, c.voided, f.card_fingerprint
       FROM completed c
       JOIN fingerprints f ON f.transaction_id = c.payment_id
     ), tagged AS (
       SELECT *,
              created_at - LAG(created_at) OVER (PARTITION BY terminal_id, card_fingerprint ORDER BY created_at) AS gap,
              LAG(amount) OVER (PARTITION BY terminal_id, card_fingerprint ORDER BY created_at) AS prev_amount
       FROM with_card
     ), flagged AS (
       SELECT *,
              CASE
                WHEN gap IS NULL OR amount IS DISTINCT FROM prev_amount OR EXTRACT(EPOCH FROM gap) > ${WINDOW_SECONDS}
                THEN 1 ELSE 0
              END AS new_group
       FROM tagged
     ), grouped AS (
       SELECT *, SUM(new_group) OVER (PARTITION BY terminal_id, card_fingerprint ORDER BY created_at) AS group_num
       FROM flagged
     )
     SELECT terminal_id, card_fingerprint, group_num,
            (ARRAY_AGG(order_id ORDER BY created_at))[1] AS first_order_id,
            COUNT(*) AS dup_count,
            MIN(amount) AS amount,
            MIN(created_at) AS first_ts,
            MAX(created_at) AS last_ts,
            EXTRACT(EPOCH FROM (MAX(created_at) - MIN(created_at))) AS span_seconds,
            BOOL_OR(COALESCE(voided, false)) AS any_voided,
            (ARRAY_AGG(card_brand ORDER BY created_at))[1] AS card_brand
     FROM grouped
     GROUP BY terminal_id, card_fingerprint, group_num
     HAVING COUNT(*) > 1
     ORDER BY MIN(created_at) DESC`,
    [from, to]
  );

  const groups = rows.map((r) => {
    const dupCount = Number(r.dup_count);
    const amount = Number(r.amount);
    const spanSeconds = Number(r.span_seconds);
    const confidence = Math.round(100 - Math.min(spanSeconds / WINDOW_SECONDS, 1) * 40);
    const status = r.any_voided ? 'Resolved' : confidence >= 90 ? 'Flagged' : 'Pending';

    return {
      orderId: r.first_order_id,
      terminalId: r.terminal_id,
      amount,
      dupCount,
      confidence,
      status,
      cardBrand: r.card_brand || 'OTHER',
      firstTs: r.first_ts,
      lastTs: r.last_ts,
      excessAmount: amount * (dupCount - 1),
    };
  });

  const totalExcessAmount = groups.reduce((sum, g) => sum + g.excessAmount, 0);
  const statusCounts = groups.reduce(
    (acc, g) => ({ ...acc, [g.status]: (acc[g.status] || 0) + 1 }),
    { Flagged: 0, Pending: 0, Resolved: 0 }
  );

  return { range: { from, to }, groups, count: groups.length, totalExcessAmount, statusCounts };
}

module.exports = { getDuplicatePaymentsList, WINDOW_SECONDS };
