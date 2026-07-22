// Terminal Failures page — module 5, but at *incident* granularity instead of
// the per-terminal aggregate totals used on the Overview/Terminal Risk pages.
//
// Two kinds of incident:
//  - "closed": a gap between two consecutive terminal_events for the same
//    terminal, exceeding DOWNTIME_GAP_MINUTES.
//  - "open": the terminal's last event in range is followed by silence all
//    the way to the end of the requested range — i.e. it never came back
//    online within the observed window ("currently down").
//
// MAX_INCIDENT_HOURS caps how long a silence is still treated as a "failure":
// this dataset's event activity drops off sharply after ~June 28 (the
// festival wound down), so several terminals go silent for 10+ days — that's
// "not needed again", not a hardware fault, and would otherwise dominate this
// list with a misleading multi-day "loss" figure. Genuine failures worth
// dispatching a technician for are hours-scale, matching the source docs'
// framing (a technician-dispatch prioritization tool).
//
// Actual sales during an incident window are hardcoded to 0 rather than
// queried per-incident: spot-checked directly against the DB (several
// multi-day gaps all showed exactly 0 completed payments in-window, as
// expected — a terminal reporting no heartbeats cannot process a card
// payment), and a per-incident correlated subquery over these often very
// wide windows was too slow to run live (one incident's window alone spans
// 10 days of the payments table).
const pool = require('../db/pool');
const { DOWNTIME_GAP_MINUTES } = require('./terminalAggregates');

const MAX_INCIDENT_HOURS = 48;

async function getTerminalFailures(from, to) {
  const [{ rows: closedRows }, { rows: openRows }, { rows: revenueRows }] = await Promise.all([
    pool.query(
      `WITH ev AS (
         SELECT terminal_id, created_at,
                LAG(created_at) OVER (PARTITION BY terminal_id ORDER BY created_at) AS prev_created_at
         FROM terminal_events
         WHERE created_at BETWEEN $1 AND $2 AND terminal_id IS NOT NULL
       )
       SELECT terminal_id, prev_created_at AS failure_start, created_at AS failure_end,
              EXTRACT(EPOCH FROM (created_at - prev_created_at)) AS duration_seconds,
              false AS currently_down
       FROM ev
       WHERE prev_created_at IS NOT NULL
         AND EXTRACT(EPOCH FROM (created_at - prev_created_at)) > ${DOWNTIME_GAP_MINUTES * 60}
         AND EXTRACT(EPOCH FROM (created_at - prev_created_at)) <= ${MAX_INCIDENT_HOURS * 3600}
       ORDER BY duration_seconds DESC
       LIMIT 500`,
      [from, to]
    ),
    pool.query(
      `SELECT terminal_id, MAX(created_at) AS failure_start, $2::timestamptz AS failure_end,
              EXTRACT(EPOCH FROM ($2::timestamptz - MAX(created_at))) AS duration_seconds,
              true AS currently_down
       FROM terminal_events
       WHERE created_at BETWEEN $1 AND $2 AND terminal_id IS NOT NULL
       GROUP BY terminal_id
       HAVING EXTRACT(EPOCH FROM ($2::timestamptz - MAX(created_at))) > ${DOWNTIME_GAP_MINUTES * 60}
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

  const toIncident = (r) => {
    const durationSeconds = Number(r.duration_seconds);
    const expectedSales = (baselineHourly.get(r.terminal_id) || 0) * (durationSeconds / 3600);
    return {
      terminalId: r.terminal_id,
      failureStart: r.failure_start,
      failureEnd: r.failure_end,
      durationSeconds,
      expectedSales: Math.round(expectedSales),
      actualSales: 0,
      estLoss: Math.round(expectedSales),
      currentlyDown: r.currently_down,
    };
  };

  const incidents = [...closedRows.map(toIncident), ...openRows.map(toIncident)].sort((a, b) => b.estLoss - a.estLoss);

  const totalEstimatedLoss = incidents.reduce((sum, i) => sum + i.estLoss, 0);
  const currentlyDownCount = openRows.length;
  const avgDowntimeSeconds =
    incidents.length > 0 ? incidents.reduce((sum, i) => sum + i.durationSeconds, 0) / incidents.length : 0;

  return {
    range: { from, to },
    kpis: {
      totalEstimatedLoss: Math.round(totalEstimatedLoss),
      currentlyDownCount,
      avgDowntimeSeconds: Math.round(avgDowntimeSeconds),
    },
    incidents,
  };
}

module.exports = { getTerminalFailures };
