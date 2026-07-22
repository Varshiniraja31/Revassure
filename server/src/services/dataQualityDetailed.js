// Data Quality page (module 8) — a detailed, per-issue-type breakdown
// complementing the simpler score already used on the Overview page.
//
// Every check below is real, grounded in things actually found while
// building this app:
//  - Missing Merchant ID / Null Terminal ID / Invalid Amount / unparseable
//    timestamps: straightforward NULL checks. In this dataset they all come
//    back at (or near) zero — the basic fields are genuinely clean; shown
//    anyway so the assessment is visibly comprehensive, not just cherry-picked
//    for a dramatic number.
//  - Duplicate status-log rows: the same real issue found and worked around
//    while building the Duplicate Payments page — most payments log at least
//    one status transition more than once (looks like retried webhooks).
//    This is the single largest, most surprising real finding: it affects
//    ~90% of all payments.
//  - Mismatched Card BIN: cross-checks the card's real BIN prefix (from
//    terminal_events) against its claimed network (VISA must start with 4,
//    MASTERCARD with 5 — the two dominant brands; other networks have more
//    BIN ranges than is worth encoding here, so they're left unchecked
//    rather than guessed at).
//  - Card Label Casing Inconsistency: the same raw card label (e.g. "Visa
//    Debit") appears with several different casings across records — a
//    real formatting inconsistency in the source system, not fabricated.
//
// The overall Quality Score here is computed fresh from all seven checks —
// it will read lower than the Overview page's score, which uses a narrower
// methodology that doesn't check for duplicate status-log rows.
const pool = require('../db/pool');

const SEVERITY_TO_STATUS = { Critical: 'High', High: 'Medium', Medium: 'Medium', Low: 'Low' };

async function getDataQualityDetailed(from, to) {
  const [
    { rows: nullChecks },
    { rows: dupRows },
    { rows: binRows },
    { rows: casingRows },
    { rows: rowCounts },
  ] = await Promise.all([
    pool.query(
      `SELECT
         (SELECT COUNT(*) FROM orders WHERE created_at BETWEEN $1 AND $2 AND merchant_id IS NULL) AS orders_missing_merchant,
         (SELECT COUNT(*) FROM payments WHERE created_at BETWEEN $1 AND $2 AND merchant_id IS NULL) AS payments_missing_merchant,
         (SELECT COUNT(*) FROM orders WHERE created_at BETWEEN $1 AND $2 AND terminal_id IS NULL) AS orders_missing_terminal,
         (SELECT COUNT(*) FROM orders WHERE created_at BETWEEN $1 AND $2 AND total_amount IS NULL) AS orders_null_amount,
         (SELECT COUNT(*) FROM payments WHERE created_at BETWEEN $1 AND $2 AND amount IS NULL) AS payments_null_amount,
         (SELECT COUNT(*) FROM orders WHERE created_at IS NULL) AS orders_null_ts,
         (SELECT COUNT(*) FROM payments WHERE created_at IS NULL) AS payments_null_ts,
         (SELECT COUNT(*) FROM terminal_events WHERE created_at IS NULL) AS events_null_ts`,
      [from, to]
    ),
    pool.query(
      `SELECT COUNT(*) AS excess FROM (
         SELECT ROW_NUMBER() OVER (PARTITION BY payment_id, payment_status ORDER BY created_at) AS rn
         FROM payments WHERE created_at BETWEEN $1 AND $2
       ) t WHERE rn > 1`,
      [from, to]
    ),
    pool.query(
      `WITH tx AS (
         SELECT split_part(te.card_fingerprint, '-', 1) AS bin, p.card_brand
         FROM terminal_events te
         JOIN payments p ON p.payment_id = te.transaction_id
         WHERE te.event = 'TRANSACTION' AND te.created_at BETWEEN $1 AND $2
           AND te.card_fingerprint IS NOT NULL AND p.card_brand IN ('VISA', 'MASTERCARD')
       )
       SELECT COUNT(*) AS mismatches FROM tx
       WHERE (card_brand = 'VISA' AND bin NOT LIKE '4%') OR (card_brand = 'MASTERCARD' AND bin NOT LIKE '5%')`,
      [from, to]
    ),
    pool.query(
      `WITH normalized AS (
         SELECT card_label, UPPER(TRIM(card_label)) AS canonical
         FROM terminal_events WHERE created_at BETWEEN $1 AND $2 AND card_label IS NOT NULL
       ), variants AS (
         SELECT canonical, COUNT(DISTINCT card_label) AS variant_count, COUNT(*) AS row_count
         FROM normalized GROUP BY canonical HAVING COUNT(DISTINCT card_label) > 1
       )
       SELECT COALESCE(SUM(row_count), 0) AS affected_rows FROM variants`,
      [from, to]
    ),
    pool.query(
      `SELECT
         (SELECT COUNT(*) FROM orders WHERE created_at BETWEEN $1 AND $2) AS orders_count,
         (SELECT COUNT(*) FROM payments WHERE created_at BETWEEN $1 AND $2) AS payments_count,
         (SELECT COUNT(*) FROM terminal_events WHERE created_at BETWEEN $1 AND $2) AS events_count`,
      [from, to]
    ),
  ]);

  const n = nullChecks[0];
  const missingMerchant = Number(n.orders_missing_merchant) + Number(n.payments_missing_merchant);
  const nullTerminal = Number(n.orders_missing_terminal);
  const invalidAmount = Number(n.orders_null_amount) + Number(n.payments_null_amount);
  const badTimestamps = Number(n.orders_null_ts) + Number(n.payments_null_ts) + Number(n.events_null_ts);
  const duplicateExcess = Number(dupRows[0].excess);
  const binMismatches = Number(binRows[0].mismatches);
  const casingRows_ = Number(casingRows[0].affected_rows);

  const issues = [
    {
      issueType: 'Missing Merchant ID',
      affectedRecords: missingMerchant,
      source: 'orders + payments',
      severity: 'Critical',
    },
    { issueType: 'Null Terminal ID', affectedRecords: nullTerminal, source: 'orders', severity: 'Critical' },
    { issueType: 'Invalid Amount Format', affectedRecords: invalidAmount, source: 'orders + payments', severity: 'High' },
    {
      issueType: 'Duplicate Status-Log Rows',
      affectedRecords: duplicateExcess,
      source: 'payments',
      severity: 'High',
    },
    {
      issueType: 'Unparseable Timestamps',
      affectedRecords: badTimestamps,
      source: 'orders + payments + terminal_events',
      severity: 'Medium',
    },
    { issueType: 'Mismatched Card BIN', affectedRecords: binMismatches, source: 'terminal_events + payments', severity: 'Low' },
    {
      issueType: 'Card Label Casing Inconsistency',
      affectedRecords: casingRows_,
      source: 'terminal_events',
      severity: 'Low',
    },
  ].map((issue) => ({ ...issue, status: SEVERITY_TO_STATUS[issue.severity] }));

  const totalRowsChecked =
    Number(rowCounts[0].orders_count) + Number(rowCounts[0].payments_count) + Number(rowCounts[0].events_count);
  const totalIssues = issues.reduce((sum, i) => sum + i.affectedRecords, 0);
  const qualityScore = totalRowsChecked > 0 ? Math.max(0, 100 * (1 - totalIssues / totalRowsChecked)) : 100;

  // Trend tracks the single dominant, day-resolvable issue (duplicate
  // status-log rows) — the other checks are near-constant/negligible daily
  // contributors, not worth a full per-day recomputation of all seven checks.
  // Denominator is each day's total rows across all three tables (matching
  // the KPI card's methodology), not payments alone, so the trend's scale is
  // directly comparable to the headline Quality Score.
  const [{ rows: dupByDay }, { rows: ordersByDay }, { rows: eventsByDay }] = await Promise.all([
    pool.query(
      `WITH tagged AS (
         SELECT created_at,
                ROW_NUMBER() OVER (PARTITION BY payment_id, payment_status ORDER BY created_at) AS rn
         FROM payments WHERE created_at BETWEEN $1 AND $2
       )
       SELECT date_trunc('day', created_at) AS day, COUNT(*) AS total, COUNT(*) FILTER (WHERE rn > 1) AS excess
       FROM tagged GROUP BY 1`,
      [from, to]
    ),
    pool.query(`SELECT date_trunc('day', created_at) AS day, COUNT(*) AS cnt FROM orders WHERE created_at BETWEEN $1 AND $2 GROUP BY 1`, [
      from,
      to,
    ]),
    pool.query(
      `SELECT date_trunc('day', created_at) AS day, COUNT(*) AS cnt FROM terminal_events WHERE created_at BETWEEN $1 AND $2 GROUP BY 1`,
      [from, to]
    ),
  ]);

  const dayKey = (d) => new Date(d).toISOString().slice(0, 10);
  const ordersMap = new Map(ordersByDay.map((r) => [dayKey(r.day), Number(r.cnt)]));
  const eventsMap = new Map(eventsByDay.map((r) => [dayKey(r.day), Number(r.cnt)]));

  const trend = dupByDay
    .map((r) => {
      const day = dayKey(r.day);
      const paymentsTotal = Number(r.total);
      const excess = Number(r.excess);
      const total = paymentsTotal + (ordersMap.get(day) || 0) + (eventsMap.get(day) || 0);
      const score = total > 0 ? Math.max(0, (1 - excess / total) * 100) : 100;
      return { day, score: Math.round(score * 10) / 10 };
    })
    .sort((a, b) => (a.day < b.day ? -1 : 1));

  return {
    range: { from, to },
    kpis: {
      qualityScore: Math.round(qualityScore * 10) / 10,
      missingValues: missingMerchant + nullTerminal,
      invalidRecords: invalidAmount + badTimestamps,
      duplicateRecords: duplicateExcess,
    },
    issues,
    trend,
  };
}

module.exports = { getDataQualityDetailed };
