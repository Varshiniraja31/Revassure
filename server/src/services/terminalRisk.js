// Module 2 (Terminal Revenue-Risk Scoring) + module 5 (Terminal Hardware Failure
// & Revenue Loss Estimation) — both derived from the shared terminal aggregates.

const FAILURE_RATE_CAP = 0.3; // 30% cancelled-order rate treated as max risk
const LATENCY_MS_CAP = 1500; // 1.5s avg API latency treated as max risk

function scoreTerminal(t, rangeHours) {
  const failureRate = t.total_orders > 0 ? t.cancelled_orders / t.total_orders : 0;
  const failureNorm = Math.min(failureRate / FAILURE_RATE_CAP, 1);

  const latencyNorm = t.avg_latency != null ? Math.min(t.avg_latency / LATENCY_MS_CAP, 1) : 0;

  const rangeSeconds = rangeHours * 3600;
  const downtimeRatio = rangeSeconds > 0 ? t.downtime_seconds / rangeSeconds : 0;
  const downtimeNorm = Math.min(downtimeRatio / 0.5, 1);

  const score = Math.round(100 * (0.4 * failureNorm + 0.3 * latencyNorm + 0.3 * downtimeNorm));
  const bucket = score >= 66 ? 'High' : score >= 33 ? 'Medium' : 'Low';
  return { score, bucket, failureRate, downtimeRatio };
}

function buildTerminalRisk(terminals, rangeHours) {
  const scored = terminals.map((t) => ({ ...t, ...scoreTerminal(t, rangeHours) }));

  const buckets = { Low: 0, Medium: 0, High: 0 };
  for (const t of scored) buckets[t.bucket] += 1;

  const highRiskTerminals = scored
    .filter((t) => t.bucket === 'High')
    .sort((a, b) => b.score - a.score);

  const topDowntimeLoss = [...scored]
    .filter((t) => t.downtimeLoss > 0)
    .sort((a, b) => b.downtimeLoss - a.downtimeLoss);

  const totalDowntimeLoss = scored.reduce((sum, t) => sum + t.downtimeLoss, 0);

  return {
    scored,
    buckets,
    highRiskCount: highRiskTerminals.length,
    highRiskTerminals,
    topDowntimeLoss,
    totalDowntimeLoss,
  };
}

module.exports = { buildTerminalRisk, scoreTerminal };
