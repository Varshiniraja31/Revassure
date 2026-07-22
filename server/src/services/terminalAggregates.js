// Shared heavy query: per-terminal aggregates used by both the Terminal Risk /
// Terminal Failure module (2 & 5) and the Missed Revenue / stockout module (4).
// Computed once per request and passed around, since the gap-analysis window
// functions here are the most expensive queries in the app.
const pool = require('../db/pool');

const DOWNTIME_GAP_MINUTES = 20; // terminal_events gap treated as "terminal offline"
const STALL_GAP_HOURS = 4; // completed-payment gap treated as a possible stockout

async function getTerminalAggregates(from, to) {
  const { rows: orderRows } = await pool.query(
    `SELECT terminal_id,
            COUNT(*) AS total_orders,
            COUNT(*) FILTER (WHERE order_status = 'PAYMENT_CANCELLED') AS cancelled_orders,
            COUNT(*) FILTER (WHERE order_status = 'PENDING') AS pending_orders
     FROM orders
     WHERE created_at BETWEEN $1 AND $2 AND terminal_id IS NOT NULL
     GROUP BY terminal_id`,
    [from, to]
  );

  const { rows: latencyRows } = await pool.query(
    `SELECT terminal_id, AVG(request_time_taken) AS avg_latency
     FROM api_calls
     WHERE request_ts BETWEEN $1 AND $2 AND terminal_id IS NOT NULL AND request_time_taken IS NOT NULL
     GROUP BY terminal_id`,
    [from, to]
  );

  const { rows: revenueRows } = await pool.query(
    `SELECT o.terminal_id,
            SUM(p.amount) AS completed_revenue,
            COUNT(*) AS completed_count
     FROM payments p
     JOIN orders o ON o.order_id = p.order_id
     WHERE p.payment_status = 'PAYMENT_COMPLETED' AND p.created_at BETWEEN $1 AND $2 AND o.terminal_id IS NOT NULL
     GROUP BY o.terminal_id`,
    [from, to]
  );

  // module 5 signal: gaps in the terminal's own heartbeat/event stream
  const { rows: downtimeRows } = await pool.query(
    `WITH ev AS (
       SELECT terminal_id, created_at,
              created_at - LAG(created_at) OVER (PARTITION BY terminal_id ORDER BY created_at) AS gap
       FROM terminal_events
       WHERE created_at BETWEEN $1 AND $2 AND terminal_id IS NOT NULL
     )
     SELECT terminal_id,
            COALESCE(SUM(EXTRACT(EPOCH FROM gap)) FILTER (WHERE gap > INTERVAL '${DOWNTIME_GAP_MINUTES} minutes'), 0) AS downtime_seconds,
            MAX(gap) AS longest_gap
     FROM ev
     GROUP BY terminal_id`,
    [from, to]
  );

  // module 4 signal: gaps in completed *sales* (independent of device health)
  const { rows: stallRows } = await pool.query(
    `WITH completed AS (
       SELECT o.terminal_id, p.created_at
       FROM payments p
       JOIN orders o ON o.order_id = p.order_id
       WHERE p.payment_status = 'PAYMENT_COMPLETED' AND p.created_at BETWEEN $1 AND $2 AND o.terminal_id IS NOT NULL
     ), gaps AS (
       SELECT terminal_id, created_at,
              created_at - LAG(created_at) OVER (PARTITION BY terminal_id ORDER BY created_at) AS gap
       FROM completed
     )
     SELECT terminal_id,
            COALESCE(SUM(EXTRACT(EPOCH FROM gap)) FILTER (WHERE gap > INTERVAL '${STALL_GAP_HOURS} hours'), 0) AS stall_seconds,
            MAX(gap) AS longest_stall
     FROM gaps
     GROUP BY terminal_id`,
    [from, to]
  );

  const rangeHours = Math.max((new Date(to) - new Date(from)) / 3_600_000, 1);

  const byTerminal = new Map();
  const ensure = (id) => {
    if (!byTerminal.has(id)) {
      byTerminal.set(id, {
        terminal_id: id,
        total_orders: 0,
        cancelled_orders: 0,
        pending_orders: 0,
        avg_latency: null,
        completed_revenue: 0,
        completed_count: 0,
        downtime_seconds: 0,
        longest_gap_seconds: 0,
        stall_seconds: 0,
        longest_stall_seconds: 0,
      });
    }
    return byTerminal.get(id);
  };

  for (const r of orderRows) {
    const t = ensure(r.terminal_id);
    t.total_orders = Number(r.total_orders);
    t.cancelled_orders = Number(r.cancelled_orders);
    t.pending_orders = Number(r.pending_orders);
  }
  for (const r of latencyRows) {
    ensure(r.terminal_id).avg_latency = Number(r.avg_latency);
  }
  for (const r of revenueRows) {
    const t = ensure(r.terminal_id);
    t.completed_revenue = Number(r.completed_revenue) || 0;
    t.completed_count = Number(r.completed_count) || 0;
  }
  for (const r of downtimeRows) {
    const t = ensure(r.terminal_id);
    t.downtime_seconds = Number(r.downtime_seconds) || 0;
    t.longest_gap_seconds = r.longest_gap ? secondsFromPgInterval(r.longest_gap) : 0;
  }
  for (const r of stallRows) {
    const t = ensure(r.terminal_id);
    t.stall_seconds = Number(r.stall_seconds) || 0;
    t.longest_stall_seconds = r.longest_stall ? secondsFromPgInterval(r.longest_stall) : 0;
  }

  const terminals = [...byTerminal.values()].map((t) => {
    const baselineHourlyRevenue = t.completed_revenue > 0 ? t.completed_revenue / rangeHours : 0;
    // residual: sales-gap time not already explained by device downtime = stockout signal
    const stockoutSeconds = Math.max(0, t.stall_seconds - t.downtime_seconds);
    return {
      ...t,
      baselineHourlyRevenue,
      downtimeLoss: baselineHourlyRevenue * (t.downtime_seconds / 3600),
      stockoutSeconds,
      missedRevenue: baselineHourlyRevenue * (stockoutSeconds / 3600),
    };
  });

  return { terminals, rangeHours };
}

function secondsFromPgInterval(interval) {
  if (typeof interval === 'number') return interval;
  if (!interval) return 0;
  const { days = 0, hours = 0, minutes = 0, seconds = 0 } = interval;
  return days * 86400 + hours * 3600 + minutes * 60 + seconds;
}

module.exports = { getTerminalAggregates, DOWNTIME_GAP_MINUTES, STALL_GAP_HOURS };
