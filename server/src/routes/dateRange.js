// Full span of the real dataset in E:\TransactionData 2\TransactionData
const DEFAULT_FROM = '2026-06-24T00:00:00.000Z';
const DEFAULT_TO = '2026-07-09T23:59:59.999Z';

function resolveRange(req) {
  const from = req.query.from ? new Date(req.query.from).toISOString() : DEFAULT_FROM;
  const to = req.query.to ? new Date(req.query.to).toISOString() : DEFAULT_TO;
  return { from, to };
}

// The gap-analysis and multi-million-row queries behind these endpoints take
// real time to compute; the source data is a static historical export, so the
// result for a given range never changes. Cache in memory per-route rather
// than recomputing on every page load/refresh.
function cachedRangeHandler(computeFn) {
  const cache = new Map();
  return async (req, res) => {
    try {
      const { from, to } = resolveRange(req);
      const key = `${from}|${to}`;
      if (!cache.has(key)) {
        cache.set(
          key,
          computeFn(from, to).catch((err) => {
            cache.delete(key);
            throw err;
          })
        );
      }
      // Server-side memoization above already avoids recomputation; the browser's
      // own HTTP cache must stay out of the way so a code change here is always
      // reflected on next reload instead of being silently served stale.
      res.set('Cache-Control', 'no-store');
      res.json(await cache.get(key));
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Failed to compute response', message: err.message });
    }
  };
}

module.exports = { DEFAULT_FROM, DEFAULT_TO, resolveRange, cachedRangeHandler };
