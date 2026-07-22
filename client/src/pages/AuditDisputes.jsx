import { useEffect, useState } from 'react';
import Topbar from '../components/Topbar';
import { presetToRange } from '../components/RangePresetBar';
import FilterDropdown from '../components/FilterDropdown';
import AuditSearchTable from '../components/AuditSearchTable';
import { fetchAuditSearch } from '../api/auditSearch';

const STATUS_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'Flagged', label: 'Flagged' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Resolved', label: 'Resolved' },
];

export default function AuditDisputes() {
  const [preset, setPreset] = useState('full');
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 300);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    setError(null);
    const { from, to } = presetToRange(preset);
    fetchAuditSearch({ from, to, q: debouncedQuery, status })
      .then(setData)
      .catch((err) => setError(err.message));
  }, [preset, status, debouncedQuery]);

  const range = presetToRange(preset);

  return (
    <div className="main">
      <Topbar from={range.from} to={range.to} crumb="Audit & Disputes" preset={preset} onPresetChange={setPreset} />

      <div className="page-title">Transaction Audit &amp; Dispute Resolution</div>
      <div className="page-subtitle">Search, investigate, and resolve transaction disputes — real data, live query</div>

      <div className="card" style={{ padding: 0, marginBottom: 20 }}>
        <div className="search-bar">
          <span>🔍</span>
          <input
            type="text"
            placeholder="Search by Order ID, Terminal, or Amount…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 4 }}>
        <FilterDropdown value={status} onChange={setStatus} options={STATUS_OPTIONS} />
      </div>

      {error ? (
        <div className="loading-note">Failed to search: {error}</div>
      ) : !data ? (
        <div className="loading-note">Searching…</div>
      ) : (
        <>
          <div className="page-subtitle" style={{ marginTop: 4 }}>
            {data.results.length}
            {data.truncated ? '+' : ''} result{data.results.length === 1 ? '' : 's'}
            {data.truncated ? ' — narrow your search or date range to see more' : ''}
          </div>
          <div className="card" style={{ padding: 0 }}>
            <AuditSearchTable results={data.results} />
          </div>
        </>
      )}
    </div>
  );
}
