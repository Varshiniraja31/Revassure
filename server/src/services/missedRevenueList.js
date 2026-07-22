// Missed Revenue page — module 4 (stockout detection) at *incident*
// granularity. The mockup's "Vendor" is this dataset's terminal (single
// merchant, no separate vendor entity — same substitution used throughout).
//
// A candidate incident is a gap between two consecutive completed payments
// at a terminal exceeding STALL_GAP_HOURS. Not every such gap is a genuine
// stockout though — some are really the terminal being offline (already
// covered by the Terminal Failures page), which would double-count the same
// underlying event under two different modules. To distinguish them, each
// candidate is kept only if the terminal was still reporting terminal_events
// at a reasonable heartbeat density during the window (i.e. genuinely
// healthy, just not selling) — this mirrors the stockoutSeconds residual
// (stall_seconds minus downtime_seconds) already used for the Overview KPI,
// just applied per-incident instead of as a range-wide total.
//
// MAX_INCIDENT_HOURS caps how long a sales gap still counts as a stockout,
// for the same reason as Terminal Failures: this event's activity drops off
// sharply after ~June 28, so some terminals simply weren't used again — that
// reads as an enormous "missed revenue" figure if left uncapped, but it's the
// event ending, not a vendor running out of stock.
//
// "Current Rate" is 0 by construction: the whole incident window is, by
// definition, a period with zero completed payments.
const pool = require('../db/pool');
const { STALL_GAP_HOURS } = require('./terminalAggregates');

const MAX_INCIDENT_HOURS = 48;
const MIN_EVENTS_PER_HOUR_ALIVE = 1; // heartbeat density required to call the terminal "still healthy"

async function getMissedRevenueList(from, to) {
  const [{ rows: closedRows }, { rows: openRows }, { rows: revenueRows }] = await Promise.all([
    pool.query(
      `WITH completed AS (
         SELECT o.terminal_id, p.created_at
         FROM payments p
         JOIN orders o ON o.order_id = p.order_id
         WHERE p.payment_status = 'PAYMENT_COMPLETED' AND p.created_at BETWEEN $1 AND $2 AND o.terminal_id IS NOT NULL
       ), gaps AS (
         SELECT terminal_id, created_at,
                LAG(created_at) OVER (PARTITION BY terminal_id ORDER BY created_at) AS prev_created_at
         FROM completed
       )
       SELECT terminal_id, prev_created_at AS stall_start, created_at AS stall_end,
              EXTRACT(EPOCH FROM (created_at - prev_created_at)) AS duration_seconds,
              false AS currently_stalled
       FROM gaps
       WHERE prev_created_at IS NOT NULL
         AND EXTRACT(EPOCH FROM (created_at - prev_created_at)) > ${STALL_GAP_HOURS * 3600}
         AND EXTRACT(EPOCH FROM (created_at - prev_created_at)) <= ${MAX_INCIDENT_HOURS * 3600}
       ORDER BY duration_seconds DESC
       LIMIT 500`,
      [from, to]
    ),
    pool.query(
      `WITH completed AS (
         SELECT o.terminal_id, p.created_at
         FROM payments p
         JOIN orders o ON o.order_id = p.order_id
         WHERE p.payment_status = 'PAYMENT_COMPLETED' AND p.created_at BETWEEN $1 AND $2 AND o.terminal_id IS NOT NULL
       )
       SELECT terminal_id, MAX(created_at) AS stall_start, $2::timestamptz AS stall_end,
              EXTRACT(EPOCH FROM ($2::timestamptz - MAX(created_at))) AS duration_seconds,
              true AS currently_stalled
       FROM completed
       GROUP BY terminal_id
       HAVING EXTRACT(EPOCH FROM ($2::timestamptz - MAX(created_at))) > ${STALL_GAP_HOURS * 3600}
          AND EXTRACT(EPOCH FROM ($2::timestamptz - MAX(created_at))) <= ${MAX_INCIDENT_HOURS * 3600}`,
      [from, to]
    ),
    pool.query(
      `SELECT o.terminal_id, SUM(p.amount) AS total
       FROM payments p
       JOIN orders o ON o.order_id = p.order_id
       WHERE p.payment_status = 'PAYMENT_COMPLETED' AND p.created_at BETWEEN $1 AND $2 AND o.terminal_id IS NOT NULL
       GROUP BY o.terminal_id`,
      [from, to]
    ),
  ]);

  const rangeHours = Math.max((new Date(to) - new Date(from)) / 3_600_000, 1);
  const baselineHourly = new Map(revenueRows.map((r) => [r.terminal_id, Number(r.total) / rangeHours]));

  const candidates = [...closedRows, ...openRows];

  // Per-candidate "still alive" check (indexed on terminal_events(terminal_id, created_at)).
  const aliveChecks = await Promise.all(
    candidates.map((c) =>
      pool.query(
        `SELECT COUNT(*) AS cnt FROM terminal_events WHERE terminal_id = $1 AND created_at BETWEEN $2 AND $3`,
        [c.terminal_id, c.stall_start, c.stall_end]
      )
    )
  );

  const incidents = candidates
    .map((r, i) => {
      const durationSeconds = Number(r.duration_seconds);
      const durationHours = durationSeconds / 3600;
      const eventCount = Number(aliveChecks[i].rows[0].cnt);
      const stillHealthy = eventCount >= MIN_EVENTS_PER_HOUR_ALIVE * durationHours;
      if (!stillHealthy) return null; // overlaps a device failure — leave it to the Terminal Failures page

      const baselineRate = baselineHourly.get(r.terminal_id) || 0;
      const estMissedRevenue = Math.round(baselineRate * durationHours);
      return {
        terminalId: r.terminal_id,
        lastSaleAt: r.stall_start,
        durationSeconds,
        baselineRatePerHour: Math.round(baselineRate),
        currentRatePerHour: 0,
        estMissedRevenue,
        currentlyStalled: r.currently_stalled,
        status: r.currently_stalled ? (durationHours >= STALL_GAP_HOURS * 2 ? 'Flagged' : 'Pending') : 'Resolved',
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.estMissedRevenue - a.estMissedRevenue);

  const totalMissedRevenue = incidents.reduce((sum, i) => sum + i.estMissedRevenue, 0);
  const vendorsFlaggedCount = new Set(incidents.filter((i) => i.status !== 'Resolved').map((i) => i.terminalId)).size;

  return {
    range: { from, to },
    kpis: {
      vendorsFlagged: vendorsFlaggedCount,
      totalMissedRevenue,
    },
    incidents,
  };
}

module.exports = { getMissedRevenueList };
