// Terminal Risk page — full per-terminal breakdown built on the same
// scoring logic used by the Overview KPIs (terminalRisk.js / terminalAggregates.js),
// just exposed as a ranked list instead of aggregate counts.
const { getTerminalAggregates } = require('./terminalAggregates');
const { buildTerminalRisk } = require('./terminalRisk');

const RISK_BINS = [
  { label: '0-20', min: 0, max: 20 },
  { label: '21-40', min: 21, max: 40 },
  { label: '41-60', min: 41, max: 60 },
  { label: '61-80', min: 61, max: 80 },
  { label: '81-100', min: 81, max: 100 },
];

async function getTerminalRiskList(from, to) {
  const { terminals, rangeHours } = await getTerminalAggregates(from, to);
  const { scored, buckets, highRiskTerminals } = buildTerminalRisk(terminals, rangeHours);

  const ranked = [...scored]
    .sort((a, b) => b.score - a.score)
    .map((t, i) => ({
      terminalId: t.terminal_id,
      successRatePct: t.total_orders > 0 ? Math.round((1 - t.failureRate) * 1000) / 10 : null,
      avgLatencyMs: t.avg_latency != null ? Math.round(t.avg_latency) : null,
      uptimePct: Math.round((1 - t.downtimeRatio) * 1000) / 10,
      score: t.score,
      bucket: t.bucket,
      rank: i + 1,
    }));

  const revenueAtRisk = Math.round(highRiskTerminals.reduce((sum, t) => sum + t.downtimeLoss, 0));
  const avgRiskScore = scored.length > 0 ? Math.round((scored.reduce((sum, t) => sum + t.score, 0) / scored.length) * 10) / 10 : 0;

  const riskDistribution = RISK_BINS.map((bin) => ({
    label: bin.label,
    count: scored.filter((t) => t.score >= bin.min && t.score <= bin.max).length,
  }));

  return {
    range: { from, to },
    kpis: {
      highRiskCount: buckets.High,
      revenueAtRisk,
      avgRiskScore,
    },
    terminals: ranked,
    riskDistribution,
    meta: { terminalCount: scored.length },
  };
}

module.exports = { getTerminalRiskList };
