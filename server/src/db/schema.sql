-- RevAssure schema: only the columns the Overview page's detection logic needs.
-- Full raw JSON payloads stay in the source CSVs for later audit-lookup work.

DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS terminal_events;
DROP TABLE IF EXISTS api_calls;

CREATE TABLE orders (
  order_id TEXT PRIMARY KEY,
  merchant_id TEXT,
  terminal_id TEXT,
  reference_id TEXT,
  total_amount BIGINT,
  order_status TEXT,
  created_at TIMESTAMPTZ
);
CREATE INDEX idx_orders_terminal ON orders (terminal_id);
CREATE INDEX idx_orders_created_at ON orders (created_at);
CREATE INDEX idx_orders_status ON orders (order_status);

-- one row per payment status transition, matching the source CSVs
CREATE TABLE payments (
  id BIGSERIAL PRIMARY KEY,
  payment_id TEXT,
  order_id TEXT,
  transaction_id TEXT,
  amount BIGINT,
  merchant_id TEXT,
  payment_status TEXT,
  card_brand TEXT,
  store_id TEXT,
  voided BOOLEAN,
  void_status TEXT,
  created_at TIMESTAMPTZ
);
CREATE INDEX idx_payments_order ON payments (order_id);
CREATE INDEX idx_payments_payment_id ON payments (payment_id);
CREATE INDEX idx_payments_transaction_id ON payments (transaction_id);
CREATE INDEX idx_payments_created_at ON payments (created_at);
CREATE INDEX idx_payments_status ON payments (payment_status);
-- supports "completed payments in range" scans feeding the revenue/gap-analysis queries
CREATE INDEX idx_payments_status_created ON payments (payment_status, created_at);

CREATE TABLE terminal_events (
  event_id TEXT PRIMARY KEY,
  terminal_id TEXT,
  event TEXT,
  order_id TEXT,
  transaction_id TEXT,
  card_fingerprint TEXT, -- bin+truncatedPan from TRANSACTION events only; used for duplicate-charge matching
  pos_entry_mode TEXT, -- ISO 8583 entry mode from TRANSACTION events; 07=contactless, 05=chip insert
  card_label TEXT, -- e.g. "Visa Debit" — used to classify debit vs credit for the processing-fee estimate
  created_at TIMESTAMPTZ
);
CREATE INDEX idx_terminal_events_terminal ON terminal_events (terminal_id);
CREATE INDEX idx_terminal_events_created_at ON terminal_events (created_at);
CREATE INDEX idx_terminal_events_event ON terminal_events (event);
CREATE INDEX idx_terminal_events_transaction_id ON terminal_events (transaction_id) WHERE transaction_id IS NOT NULL;
-- supports the PARTITION BY terminal_id ORDER BY created_at gap-analysis window functions
CREATE INDEX idx_terminal_events_terminal_created ON terminal_events (terminal_id, created_at);

-- trimmed api-log: only what feeds the latency component of the terminal risk score
CREATE TABLE api_calls (
  request_id TEXT PRIMARY KEY,
  terminal_id TEXT,
  order_id TEXT,
  payment_id TEXT,
  call_type TEXT,
  status_code INT,
  request_time_taken NUMERIC,
  request_ts TIMESTAMPTZ
);
CREATE INDEX idx_api_calls_terminal ON api_calls (terminal_id);
CREATE INDEX idx_api_calls_request_ts ON api_calls (request_ts);
