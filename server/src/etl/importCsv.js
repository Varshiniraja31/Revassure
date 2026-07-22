// Streams the real transaction CSVs (E:\TransactionData 2\TransactionData) into Postgres.
// Only the columns the Overview page's detection logic needs are kept — raw JSON
// payloads in api-log/terminal-events stay in the source CSVs, not the DB.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { parse } = require('csv-parse');
const pool = require('../db/pool');

const DATA_DIR = process.env.TRANSACTION_DATA_DIR || 'E:\\TransactionData 2\\TransactionData';
const BATCH_SIZE = 1000;

// Many timestamp fields in these exports are double-quoted as data, e.g. a cell
// containing the literal text `"2026-06-24T15:08:58.471Z"` (quote chars included).
function cleanTimestamp(v) {
  if (!v) return null;
  const stripped = String(v).replace(/^"+|"+$/g, '').trim();
  if (!stripped) return null;
  const d = new Date(stripped);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function cleanInt(v) {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : Math.trunc(n);
}

function cleanNum(v) {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}

function cleanText(v) {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s === '' ? null : s;
}

// TRANSACTION events carry the card's bin + truncatedPan nested in event_body
// JSON — used as a card fingerprint for duplicate-charge matching, since many
// payments legitimately share the same (terminal, amount) at a fixed-price
// vendor and amount alone is not a reliable duplicate signal.
function parseTransactionDetails(eventType, eventBodyRaw) {
  if (eventType !== 'TRANSACTION' || !eventBodyRaw) {
    return { cardFingerprint: null, posEntryMode: null, cardLabel: null };
  }
  try {
    const body = JSON.parse(eventBodyRaw);
    const details = body?.data?.transactionDetails;
    const truncatedPan = details?.truncatedPan;
    const bin = body?.bin;
    const cardFingerprint = truncatedPan ? (bin ? `${bin}-${truncatedPan}` : truncatedPan) : null;
    return {
      cardFingerprint,
      posEntryMode: details?.posEntryMode || null,
      cardLabel: details?.cardLabel || null,
    };
  } catch {
    return { cardFingerprint: null, posEntryMode: null, cardLabel: null };
  }
}

function listCsvFiles(subdir) {
  const dir = path.join(DATA_DIR, subdir);
  return fs
    .readdirSync(dir)
    .filter((f) => f.toLowerCase().endsWith('.csv'))
    .map((f) => path.join(dir, f));
}

async function insertBatch(columns, table, rows) {
  if (rows.length === 0) return;
  const cols = columns.join(', ');
  const values = [];
  const placeholders = rows
    .map((row, i) => {
      const base = i * columns.length;
      const ph = columns.map((_, j) => `$${base + j + 1}`).join(', ');
      values.push(...row);
      return `(${ph})`;
    })
    .join(', ');
  const sql = `INSERT INTO ${table} (${cols}) VALUES ${placeholders} ON CONFLICT DO NOTHING`;
  await pool.query(sql, values);
}

async function importFile({ file, table, columns, mapRow }) {
  let batch = [];
  let total = 0;
  const parser = fs.createReadStream(file).pipe(
    parse({
      columns: true,
      relax_column_count: true,
      relax_quotes: true,
      skip_empty_lines: true,
      bom: true,
    })
  );

  try {
    for await (const record of parser) {
      const row = mapRow(record);
      if (row) {
        batch.push(row);
        total += 1;
      }
      if (batch.length >= BATCH_SIZE) {
        await insertBatch(columns, table, batch);
        batch = [];
      }
    }
    if (batch.length > 0) await insertBatch(columns, table, batch);
    console.log(`  ${path.basename(file)}: ${total} rows`);
  } catch (err) {
    // Some source exports are truncated/corrupted at the tail (seen in
    // log(26 jun 3rd half).csv). Flush whatever was already parsed and move
    // on rather than losing the rest of the ETL run over one bad file.
    if (batch.length > 0) await insertBatch(columns, table, batch);
    console.warn(`  ${path.basename(file)}: ${total} rows imported, then stopped early (${err.message})`);
  }
  return total;
}

async function importOrders() {
  console.log('Importing orders...');
  await pool.query('TRUNCATE orders');
  const columns = ['order_id', 'merchant_id', 'terminal_id', 'reference_id', 'total_amount', 'order_status', 'created_at'];
  let total = 0;
  for (const file of listCsvFiles('order')) {
    total += await importFile({
      file,
      table: 'orders',
      columns,
      mapRow: (r) => {
        if (!r.order_id) return null;
        return [
          cleanText(r.order_id),
          cleanText(r.merchant_id),
          cleanText(r.terminal_id),
          cleanText(r.reference_id),
          cleanInt(r.total_amount),
          cleanText(r.order_status),
          cleanTimestamp(r.created_at || r.date),
        ];
      },
    });
  }
  console.log(`orders total: ${total}`);
}

async function importPayments() {
  console.log('Importing payments...');
  await pool.query('TRUNCATE payments');
  const columns = [
    'payment_id',
    'order_id',
    'transaction_id',
    'amount',
    'merchant_id',
    'payment_status',
    'card_brand',
    'store_id',
    'voided',
    'void_status',
    'created_at',
  ];
  let total = 0;
  for (const file of listCsvFiles('payment')) {
    total += await importFile({
      file,
      table: 'payments',
      columns,
      mapRow: (r) => {
        if (!r.payment_id) return null;
        return [
          cleanText(r.payment_id),
          cleanText(r.order_id),
          cleanText(r.transaction_id),
          cleanInt(r.amount),
          cleanText(r.merchant_id),
          cleanText(r.payment_status),
          cleanText(r.card_brand),
          cleanText(r.store_id),
          cleanText(r.voided) === 'true' ? true : cleanText(r.voided) === 'false' ? false : null,
          cleanText(r.void_status),
          cleanTimestamp(r.created_at),
        ];
      },
    });
  }
  console.log(`payments total: ${total}`);
}

async function importTerminalEvents() {
  console.log('Importing terminal_events...');
  await pool.query('TRUNCATE terminal_events');
  const columns = [
    'event_id',
    'terminal_id',
    'event',
    'order_id',
    'transaction_id',
    'card_fingerprint',
    'pos_entry_mode',
    'card_label',
    'created_at',
  ];
  let total = 0;
  for (const file of listCsvFiles('terminal-events')) {
    total += await importFile({
      file,
      table: 'terminal_events',
      columns,
      mapRow: (r) => {
        if (!r.event_id) return null;
        const { cardFingerprint, posEntryMode, cardLabel } = parseTransactionDetails(r.event, r.event_body);
        return [
          cleanText(r.event_id),
          cleanText(r.terminal_id),
          cleanText(r.event),
          cleanText(r.order_id),
          cleanText(r.transaction_id),
          cardFingerprint,
          posEntryMode,
          cardLabel,
          cleanTimestamp(r.created_at),
        ];
      },
    });
  }
  console.log(`terminal_events total: ${total}`);
}

async function importApiCalls() {
  console.log('Importing api_calls...');
  await pool.query('TRUNCATE api_calls');
  const columns = ['request_id', 'terminal_id', 'order_id', 'payment_id', 'call_type', 'status_code', 'request_time_taken', 'request_ts'];
  let total = 0;
  for (const file of listCsvFiles('api-log')) {
    total += await importFile({
      file,
      table: 'api_calls',
      columns,
      mapRow: (r) => {
        if (!r.request_id) return null;
        return [
          cleanText(r.request_id),
          cleanText(r.terminal_id),
          cleanText(r.order_id),
          cleanText(r.payment_id),
          cleanText(r.call_type),
          cleanInt(r.status_code),
          cleanNum(r.request_time_taken),
          cleanTimestamp(r.request_ts),
        ];
      },
    });
  }
  console.log(`api_calls total: ${total}`);
}

const STAGES = {
  orders: importOrders,
  payments: importPayments,
  'terminal-events': importTerminalEvents,
  'api-calls': importApiCalls,
};

async function main() {
  const started = Date.now();
  const requested = process.argv.slice(2);
  const stages = requested.length > 0 ? requested : Object.keys(STAGES);
  for (const stage of stages) {
    if (!STAGES[stage]) throw new Error(`Unknown stage: ${stage}. Valid: ${Object.keys(STAGES).join(', ')}`);
    await STAGES[stage]();
  }
  console.log(`Done in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
