// Card Brand & Payment Method Analysis (module 6).
//
// "Payment Method" (Contactless vs Chip & PIN) comes from the real ISO 8583
// posEntryMode field nested in each TRANSACTION event's JSON (07 = contactless,
// 05 = chip/PIN insert — the only two values actually present in this data;
// the mockup's "Magnetic/Mobile Pay/QR Code" categories don't exist here and
// are dropped rather than fabricated).
//
// "Avg Processing Fee" uses this merchant's own real fee schedule, read
// directly from every order's control_functions JSON (verified identical
// across a sample of orders): domestic corporate debit 1.25%, credit 1.62%.
// There's no domestic *consumer* tier in this merchant's schedule at all, and
// no issuer-country field to tell domestic from international transactions,
// so this assumes all transactions are domestic (the only reasonable default
// for a single local event) and blends debit vs credit using the real split
// inferred from each TRANSACTION event's cardLabel (e.g. "Visa Debit").
const pool = require('../db/pool');
const { getCardBrandMix } = require('./revenue');

const DOMESTIC_FEE_PCT = { debit: 1.25, credit: 1.62 };

function classifyDebitCredit(cardLabel) {
  if (!cardLabel) return null;
  const lower = cardLabel.toLowerCase();
  if (lower.includes('credit')) return 'credit';
  if (lower.includes('debit')) return 'debit';
  return null; // brand-only label (e.g. plain "Mastercard") — not classifiable
}

async function getPaymentMethodMix(from, to) {
  const { rows } = await pool.query(
    `SELECT pos_entry_mode, card_label
     FROM terminal_events
     WHERE event = 'TRANSACTION' AND created_at BETWEEN $1 AND $2 AND pos_entry_mode IS NOT NULL`,
    [from, to]
  );

  const methodCounts = { Contactless: 0, 'Chip & PIN': 0, Other: 0 };
  let debitCount = 0;
  let creditCount = 0;

  for (const r of rows) {
    if (r.pos_entry_mode === '07') methodCounts.Contactless += 1;
    else if (r.pos_entry_mode === '05') methodCounts['Chip & PIN'] += 1;
    else methodCounts.Other += 1;

    const classification = classifyDebitCredit(r.card_label);
    if (classification === 'debit') debitCount += 1;
    else if (classification === 'credit') creditCount += 1;
  }

  const total = rows.length;
  const contactlessPct = total > 0 ? (methodCounts.Contactless / total) * 100 : 0;

  const classifiedTotal = debitCount + creditCount;
  const debitRatio = classifiedTotal > 0 ? debitCount / classifiedTotal : 1;
  const creditRatio = classifiedTotal > 0 ? creditCount / classifiedTotal : 0;
  const avgProcessingFeePct = debitRatio * DOMESTIC_FEE_PCT.debit + creditRatio * DOMESTIC_FEE_PCT.credit;

  return {
    methodCounts,
    contactlessPct: Math.round(contactlessPct * 10) / 10,
    avgProcessingFeePct: Math.round(avgProcessingFeePct * 100) / 100,
    sampleSize: total,
  };
}

async function getDailyVolumeByCardBrand(from, to) {
  const { rows } = await pool.query(
    `SELECT date_trunc('day', created_at) AS day,
            COALESCE(NULLIF(card_brand, ''), 'OTHER') AS brand,
            COUNT(*) AS txn_count
     FROM payments
     WHERE payment_status = 'PAYMENT_COMPLETED' AND created_at BETWEEN $1 AND $2
     GROUP BY 1, 2
     ORDER BY 1`,
    [from, to]
  );

  const days = new Map();
  for (const r of rows) {
    const day = new Date(r.day).toISOString().slice(0, 10);
    if (!days.has(day)) days.set(day, { day });
    days.get(day)[r.brand] = Number(r.txn_count);
  }
  return [...days.values()];
}

async function getCardBrands(from, to) {
  const [cardBrandMix, paymentMethod, dailyVolume] = await Promise.all([
    getCardBrandMix(from, to),
    getPaymentMethodMix(from, to),
    getDailyVolumeByCardBrand(from, to),
  ]);

  const topBrand = [...cardBrandMix].sort((a, b) => b.txnCount - a.txnCount)[0] || null;
  const totalTxns = cardBrandMix.reduce((sum, b) => sum + b.txnCount, 0);

  return {
    range: { from, to },
    kpis: {
      topCardBrand: topBrand?.brand || 'N/A',
      topCardBrandPct: topBrand && totalTxns > 0 ? Math.round((topBrand.txnCount / totalTxns) * 1000) / 10 : 0,
      contactlessMixPct: paymentMethod.contactlessPct,
      avgProcessingFeePct: paymentMethod.avgProcessingFeePct,
    },
    cardBrandMix,
    paymentMethodMix: Object.entries(paymentMethod.methodCounts)
      .filter(([, count]) => count > 0)
      .map(([method, count]) => ({ method, count })),
    dailyVolumeByCardBrand: dailyVolume,
  };
}

module.exports = { getCardBrands };
