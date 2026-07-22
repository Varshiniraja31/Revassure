const pool = require('../db/pool');
const { getTerminalAggregates } = require('./terminalAggregates');
const { buildTerminalRisk } = require('./terminalRisk');
const { buildMissedRevenue } = require('./missedRevenue');
const { getDuplicatePayments } = require('./duplicatePayments');
const { getDataQuality } = require('./dataQuality');
const { getRevenueDelta, getCardBrandMix, getRevenueTrend } = require('./revenue');

function shortTerminal(id) {
  return id ? `TRM-${id.slice(0, 6).toUpperCase()}` : 'UNKNOWN';
}

async function getPendingOrdersAmount(from, to) {
  const { rows } = await pool.query(
    `SELECT COALESCE(SUM(total_amount), 0) AS total
     FROM orders
     WHERE order_status = 'PENDING' AND created_at BETWEEN $1 AND $2`,
    [from, to]
  );
  return Number(rows[0].total);
}

function buildTopIssues({ duplicates, terminalRisk, missedRevenue, dataQuality }) {
  const issues = [];

  if (duplicates.pairs.length > 0) {
    const top = duplicates.pairs[0];
    issues.push({
      type: 'duplicate_payment',
      title: `Duplicate charge — ${shortTerminal(top.terminalId)}`,
      detail: `orders ${top.orderA.slice(0, 8)}… / ${top.orderB.slice(0, 8)}…`,
      amount: top.amount,
    });
  }

  if (terminalRisk.topDowntimeLoss.length > 0) {
    const top = terminalRisk.topDowntimeLoss[0];
    issues.push({
      type: 'terminal_downtime',
      title: `Terminal ${shortTerminal(top.terminal_id)} offline — est. loss`,
      detail: `${Math.round(top.downtime_seconds / 60)} min downtime`,
      amount: Math.round(top.downtimeLoss),
    });
  }

  if (missedRevenue.flagged.length > 0) {
    const top = missedRevenue.flagged[0];
    issues.push({
      type: 'missed_revenue',
      title: `Terminal ${shortTerminal(top.terminal_id)} sales stalled >4h`,
      detail: 'zero sales while terminal stayed healthy',
      amount: Math.round(top.missedRevenue),
    });
  }

  if (terminalRisk.highRiskTerminals.length > 0) {
    const top = terminalRisk.highRiskTerminals[0];
    issues.push({
      type: 'terminal_risk',
      title: `Terminal ${shortTerminal(top.terminal_id)} risk score ${top.score}/100`,
      detail: `${Math.round(top.failureRate * 100)}% order failure rate`,
      amount: Math.round(top.baselineHourlyRevenue * 24),
    });
  }

  if (dataQuality.missingMerchantCount > 0) {
    issues.push({
      type: 'data_quality',
      title: `Missing merchant/critical fields in ${dataQuality.missingMerchantCount.toLocaleString()} records`,
      detail: 'reconciliation confidence reduced',
      amount: Math.round(dataQuality.dataErrorsAmount || 0),
    });
  }

  return issues.sort((a, b) => b.amount - a.amount).slice(0, 6);
}

async function getOverview(from, to) {
  const [{ terminals, rangeHours }, duplicates, dataQuality, revenueDelta, cardBrandMix, pendingOrdersAmount] = await Promise.all([
    getTerminalAggregates(from, to),
    getDuplicatePayments(from, to),
    getDataQuality(from, to),
    getRevenueDelta(from, to),
    getCardBrandMix(from, to),
    getPendingOrdersAmount(from, to),
  ]);

  const terminalRisk = buildTerminalRisk(terminals, rangeHours);
  const missedRevenue = buildMissedRevenue(terminals);

  const totalCompletedTxns = cardBrandMix.reduce((s, b) => s + b.txnCount, 0);
  const avgOrderValue = totalCompletedTxns > 0 ? revenueDelta.current / totalCompletedTxns : 0;
  dataQuality.dataErrorsAmount = dataQuality.missingMerchantCount * avgOrderValue;

  const totalLeakage = duplicates.totalExcessAmount + terminalRisk.totalDowntimeLoss + missedRevenue.totalMissedRevenue;
  const revenueAtRisk = totalLeakage + pendingOrdersAmount;

  const revenueTrend = await getRevenueTrend(from, to, totalLeakage);

  const revenueLeakage = [
    { category: 'Duplicate Payments', amount: Math.round(duplicates.totalExcessAmount) },
    { category: 'Terminal Downtime', amount: Math.round(terminalRisk.totalDowntimeLoss) },
    { category: 'Missed Sales', amount: Math.round(missedRevenue.totalMissedRevenue) },
    { category: 'Data Errors', amount: Math.round(dataQuality.dataErrorsAmount) },
  ];

  const topIssues = buildTopIssues({ duplicates, terminalRisk, missedRevenue, dataQuality });

  return {
    range: { from, to },
    kpis: {
      totalRevenue: revenueDelta.current,
      totalRevenuePctChange: revenueDelta.pctChange,
      revenueAtRisk: Math.round(revenueAtRisk),
      duplicatePaymentsCount: duplicates.count,
      highRiskTerminalsCount: terminalRisk.highRiskCount,
      dataQualityScore: dataQuality.overallScore,
    },
    revenueTrend,
    topIssues,
    revenueLeakage,
    cardBrandMix,
    terminalRisk: { buckets: terminalRisk.buckets },
    qualityTrend: dataQuality.trend,
    meta: { terminalCount: terminals.length },
  };
}

module.exports = { getOverview, shortTerminal };
