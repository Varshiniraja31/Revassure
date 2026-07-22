import { useEffect, useMemo, useState } from 'react';
import Topbar from '../components/Topbar';
import KpiCard from '../components/KpiCard';
import { presetToRange } from '../components/RangePresetBar';
import FilterDropdown from '../components/FilterDropdown';
import MissedRevenueTable from '../components/MissedRevenueTable';
import { fetchMissedRevenue } from '../api/missedRevenue';
import { formatKr } from '../format';

const STATUS_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'Flagged', label: 'Flagged' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Resolved', label: 'Resolved' },
];

export default function MissedRevenue() {
  const [preset, setPreset] = useState('full');
  const [status, setStatus] = useState('all');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setData(null);
    setError(null);
    const { from, to } = presetToRange(preset);
    fetchMissedRevenue(from, to)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [preset]);

  const filteredIncidents = useMemo(() => {
    if (!data) return [];
    return data.incidents.filter((i) => status === 'all' || i.status === status);
  }, [data, status]);

  if (error) {
    return <div className="main loading-note">Failed to load missed revenue: {error}</div>;
  }
  if (!data) {
    return <div className="main loading-note">Loading real transaction data…</div>;
  }

  const { kpis, range } = data;

  return (
    <div className="main">
      <Topbar from={range.from} to={range.to} crumb="Missed Revenue" preset={preset} onPresetChange={setPreset} />

      <div className="page-title">Missed Revenue Opportunity Detection</div>
      <div className="page-subtitle">
        Terminals with an anomalous sales drop vs their established baseline — computed from real transaction data
      </div>

      <div className="kpi-row" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
        <KpiCard
          label="Terminals Flagged"
          icon="📉"
          iconBg="rgba(242,176,53,0.18)"
          value={kpis.vendorsFlagged.toLocaleString()}
          deltaLabel="active anomalies (unresolved)"
        />
        <KpiCard
          label="Total Missed Revenue"
          icon="⚠"
          iconBg="rgba(240,74,92,0.18)"
          value={formatKr(kpis.totalMissedRevenue)}
          deltaLabel="vs baseline rate"
        />
      </div>

      <div className="card" style={{ padding: 24 }}>
        <div style={{ display: 'flex', gap: 12, marginBottom: 4 }}>
          <FilterDropdown value={status} onChange={setStatus} options={STATUS_OPTIONS} />
        </div>
      </div>

      <div className="card" style={{ padding: 0, marginTop: 16 }}>
        <MissedRevenueTable incidents={filteredIncidents} rangeTo={range.to} />
      </div>
    </div>
  );
}
