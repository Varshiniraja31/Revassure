// Module 3 (Duplicate Payment Detection) — completed payments on the same
// card at the same terminal, same amount, within a 5-minute window
// (double-swipe pattern).
//
// Card identity comes from the terminal_events TRANSACTION record's
// bin+truncatedPan (card_fingerprint). Note: terminal_events.transaction_id
// actually identifies the same entity payments calls payment_id (verified
// against sample rows) — payments.transaction_id is a separate, unrelated
// settlement reference, so the join below is against payment_id. Matching on
// (terminal_id, amount) alone — without the card — was tried first and
// flagged ~65% of all completed payments as "duplicates": vendors sell at
// fixed price points, so two different customers buying the same item within
// 5 minutes of each other at a busy stall is completely normal, not a
// duplicate charge. The card fingerprint is what actually distinguishes
// "same customer swiped twice" from "two customers, same price".
//
// Implemented as a window function (LAG), not a self-join: partitioned by
// (terminal_id, card_fingerprint) and ordered by time, so cost stays linear
// instead of the near cross-product a self-join produces when many payments
// share a partition key.
//
// `completed` is deduped to one row per order_id (earliest COMPLETED
// timestamp): some orders log PAYMENT_COMPLETED more than once (a status-log
// redundancy, e.g. a retried webhook), and without the dedupe those repeat
// rows for the *same* order dominate the LAG comparison, since they're
// necessarily adjacent in time with an identical amount and card.
const pool = require('../db/pool');

const WINDOW_SECONDS = 300;

const MATCH_CTE = `
  WITH completed AS (
    SELECT DISTINCT ON (p.order_id) p.order_id, p.amount, p.payment_id, o.terminal_id, p.created_at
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
    SELECT c.terminal_id, c.amount, c.order_id, c.created_at, f.card_fingerprint
    FROM completed c
    JOIN fingerprints f ON f.transaction_id = c.payment_id
  ), tagged AS (
    SELECT terminal_id, amount, order_id, created_at,
           created_at - LAG(created_at) OVER (PARTITION BY terminal_id, card_fingerprint ORDER BY created_at) AS gap,
           LAG(order_id) OVER (PARTITION BY terminal_id, card_fingerprint ORDER BY created_at) AS prev_order_id,
           LAG(amount) OVER (PARTITION BY terminal_id, card_fingerprint ORDER BY created_at) AS prev_amount
    FROM with_card
  ), matches AS (
    SELECT terminal_id, amount, prev_order_id AS order_a, order_id AS order_b, created_at AS ts_b
    FROM tagged
    WHERE gap IS NOT NULL AND amount = prev_amount AND EXTRACT(EPOCH FROM gap) <= ${WINDOW_SECONDS}
  )
`;

async function getDuplicatePayments(from, to) {
  const [{ rows }, totalsResult] = await Promise.all([
    pool.query(`${MATCH_CTE} SELECT * FROM matches ORDER BY amount DESC LIMIT 500`, [from, to]),
    pool.query(`${MATCH_CTE} SELECT COUNT(*) AS count, COALESCE(SUM(amount), 0) AS total_excess FROM matches`, [from, to]),
  ]);

  const pairs = rows.map((r) => ({
    terminalId: r.terminal_id,
    amount: Number(r.amount),
    orderA: r.order_a,
    orderB: r.order_b,
    tsB: r.ts_b,
  }));

  const totals = totalsResult.rows[0];

  return { pairs, count: Number(totals.count), totalExcessAmount: Number(totals.total_excess) };
}

module.exports = { getDuplicatePayments, WINDOW_SECONDS };
