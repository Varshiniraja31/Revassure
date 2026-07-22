import { useEffect, useMemo, useState } from 'react';
import Topbar from '../components/Topbar';
import { presetToRange } from '../components/RangePresetBar';
import FilterDropdown from '../components/FilterDropdown';
import DuplicatePaymentsTable from '../components/DuplicatePaymentsTable';
import { fetchDuplicatePayments } from '../api/duplicatePayments';

const STATUS_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'Flagged', label: 'Flagged' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Resolved', label: 'Resolved' },
];

export default function DuplicatePayments() {
  const [preset, setPreset] = useState('full');
  const [status, setStatus] = useState('all');
  const [cardBrand, setCardBrand] = useState('all');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setData(null);
    setError(null);
    const { from, to } = presetToRange(preset);
    fetchDuplicatePayments(from, to)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [preset]);

  const cardBrandOptions = useMemo(() => {
    if (!data) return [{ value: 'all', label: 'All Card Brands' }];
    const brands = [...new Set(data.groups.map((g) => g.cardBrand))].sort();
    return [{ value: 'all', label: 'All Card Brands' }, ...brands.map((b) => ({ value: b, label: b }))];
  }, [data]);

  const filteredGroups = useMemo(() => {
    if (!data) return [];
    return data.groups.filter((g) => (status === 'all' || g.status === status) && (cardBrand === 'all' || g.cardBrand === cardBrand));
  }, [data, status, cardBrand]);

  if (error) {
    return <div className="main loading-note">Failed to load duplicate payments: {error}</div>;
  }
  if (!data) {
    return <div className="main loading-note">Loading real transaction data…</div>;
  }

  return (
    <div className="main">
      <Topbar from={data.range?.from} to={data.range?.to} crumb="Duplicate Payments" preset={preset} onPresetChange={setPreset} />

      <div className="page-title">Duplicate Payments</div>
      <div className="page-subtitle">
        Card-fingerprint matched double-charges — computed from real transaction data ({data.count} detected,{' '}
        {filteredGroups.length} shown)
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 4 }}>
        <FilterDropdown value={status} onChange={setStatus} options={STATUS_OPTIONS} />
        <FilterDropdown value={cardBrand} onChange={setCardBrand} options={cardBrandOptions} />
      </div>

      <div className="card" style={{ padding: 0 }}>
        <DuplicatePaymentsTable groups={filteredGroups} />
      </div>
    </div>
  );
}
