# RevAssure

A Revenue Assurance & Business Intelligence dashboard for POS/card-payment terminal data — built entirely on **real transaction data** (no mock/placeholder numbers), covering revenue analytics, duplicate-payment detection, terminal risk scoring, terminal failure loss estimation, missed-revenue (stockout) detection, card brand analysis, transaction audit search, and data quality assessment.

## Stack

- **Frontend**: React + Vite, [Recharts](https://recharts.org/) for charts, React Router (hash-based)
- **Backend**: Node.js + Express
- **Database**: PostgreSQL
- **Data source**: raw CSV exports (orders, payments, terminal events, API logs) from a real POS payment-terminal deployment

## Project structure

```
RevAssure/
├── client/                 React + Vite frontend
│   └── src/
│       ├── pages/           one page per dashboard module (Overview, Revenue Analytics, Duplicate Payments, …)
│       ├── components/      charts, tables, filters, shared UI
│       └── api/             fetch wrappers per backend route
└── server/                  Node/Express backend
    └── src/
        ├── db/               schema.sql, connection pool, migration runner
        ├── etl/              streaming CSV → Postgres importer
        ├── services/         business logic — one module per dashboard page
        └── routes/           Express routes exposing each service
```

## Dashboard modules

| Page | What it computes |
|---|---|
| **Overview** | Cross-module KPI summary, revenue vs. potential trend, top prioritized revenue issues |
| **Revenue Analytics** | Revenue trend, avg order value, peak hour, revenue by terminal |
| **Duplicate Payments** | Card-fingerprint-matched double charges (same card, terminal, amount within a 5-minute window) |
| **Terminal Risk** | Composite risk score per terminal (order-failure rate + API latency + heartbeat downtime) |
| **Terminal Failures** | Individual downtime incidents with estimated revenue loss (expected vs. actual sales) |
| **Missed Revenue** | Stockout detection — a terminal's sales stall while it's still reporting healthy heartbeats |
| **Card Brands** | Card brand mix, contactless vs. chip payment method split, blended processing fee estimate |
| **Audit & Disputes** | Live search across all transactions by order ID, terminal, or amount |
| **Data Quality** | Missing/invalid fields, duplicate status-log rows, card BIN/brand mismatches, label formatting inconsistencies |

## Setup

### 1. Database

PostgreSQL must be running locally. Create a database and role:

```sql
CREATE DATABASE revassure;
CREATE USER revassure_app WITH PASSWORD 'your-password';
GRANT ALL PRIVILEGES ON DATABASE revassure TO revassure_app;
```

Postgres 15+ also needs an explicit schema grant:

```sql
\c revassure
GRANT ALL ON SCHEMA public TO revassure_app;
```

### 2. Server

```bash
cd server
npm install
cp .env.example .env   # fill in DATABASE_URL and TRANSACTION_DATA_DIR
npm run migrate        # applies schema.sql
npm run etl            # streams the source CSVs into Postgres (takes a while — millions of rows)
npm run dev
```

`TRANSACTION_DATA_DIR` should point at a folder containing `order/`, `payment/`, `terminal-events/`, and `api-log/` CSV subfolders.

### 3. Client

```bash
cd client
npm install
npm run dev
```

The Vite dev server proxies `/api` requests to the backend (default `http://localhost:4000`).

## Notes on methodology

A few things worth knowing if you're reading the code:

- **No fabricated data.** Every number on every page is computed from the real CSVs. Where the source mockup this was built from showed a concept with no real equivalent in the data (e.g. "Merchant" — this dataset has exactly one merchant; "Zones" — no geography field exists), that filter/column was dropped rather than faked.
- **Duplicate payment detection** matches on card fingerprint (BIN + truncated PAN from terminal event payloads), not just terminal+amount — a naive match flagged ~65% of all transactions as "duplicates" purely because a fixed-price vendor sells the same item repeatedly.
- **Data Quality found a real, large-scale issue**: ~90% of payments have at least one duplicate status-log row (e.g. `PAYMENT_COMPLETED` logged more than once, sometimes milliseconds apart) — looks like retried webhooks in the source system.
- **Terminal downtime / stockout detection** are capped at 48 hours per incident, since this event's activity drops off sharply partway through the date range and several terminals simply go quiet afterward — that's "event ended," not an active failure or stockout.
