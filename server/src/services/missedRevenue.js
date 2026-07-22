// Module 4 (Missed Revenue Opportunity / Stockout Detection) — built on the
// stockoutSeconds residual already computed in terminalAggregates.js
// (sales-gap time not explained by device downtime).

function buildMissedRevenue(terminals) {
  const flagged = terminals
    .filter((t) => t.stockoutSeconds > 0 && t.missedRevenue > 0)
    .sort((a, b) => b.missedRevenue - a.missedRevenue);

  const totalMissedRevenue = flagged.reduce((sum, t) => sum + t.missedRevenue, 0);

  return { flagged, totalMissedRevenue, stockoutCount: flagged.length };
}

module.exports = { buildMissedRevenue };
