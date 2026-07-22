import { useEffect, useMemo, useState } from 'react';
import Topbar from '../components/Topbar';
import KpiCard from '../components/KpiCard';
import { presetToRange } from '../components/RangePresetBar';
import FilterDropdown from '../components/FilterDropdown';
import TerminalFailuresTable from '../components/TerminalFailuresTable';
import { fetchTerminalFailures } from '../api/terminalFailures';
import { formatKr, formatDuration } from '../format';

export default function TerminalFailures() {
  const [preset, setPreset] = useState('full');
  const [terminal, setTerminal] = useState('all');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setData(null);
    setError(null);
    const { from, to } = presetToRange(preset);
    fetchTerminalFailures(from, to)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [preset]);

  const terminalOptions = useMemo(() => {
    if (!data) return [{ value: 'all', label: 'All Terminals' }];
    // shortTerminal's abbreviation collides across this many distinct terminals
    // (real IDs share long common prefixes) — show the full ID here since a
    // dropdown has no space constraint, unlike the table.
    const ids = [...new Set(data.incidents.map((i) => i.terminalId))].sort();
    return [{ value: 'all', label: 'All Terminals' }, ...ids.map((id) => ({ value: id, label: id }))];
  }, [data]);

  const filteredIncidents = useMemo(() => {
    if (!data) return [];
    return data.incidents.filter((i) => terminal === 'all' || i.terminalId === terminal);
  }, [data, terminal]);

  if (error) {
    return <div className="main loading-note">Failed to load terminal failures: {error}</div>;
  }
  if (!data) {
    return <div className="main loading-note">Loading real transaction data…</div>;
  }

  const { kpis, range } = data;

  return (
    <div className="main">
      <Topbar from={range.from} to={range.to} crumb="Terminal Failures" preset={preset} onPresetChange={setPreset} />

      <div className="page-title">Terminal Failure Revenue Loss</div>
      <div className="page-subtitle">Downtime events mapped to estimated revenue impact — computed from real transaction data</div>

      <div className="kpi-row" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <KpiCard
          label="Total Estimated Loss"
          icon="⚠"
          iconBg="rgba(240,74,92,0.18)"
          value={formatKr(kpis.totalEstimatedLoss)}
          deltaLabel={`${filteredIncidents.length} incidents`}
        />
        <KpiCard
          label="Currently Down"
          icon="🔴"
          iconBg="rgba(240,74,92,0.18)"
          value={kpis.currentlyDownCount.toLocaleString()}
          deltaLabel="terminals offline at range end"
        />
        <KpiCard
          label="Avg Downtime"
          icon="⏱"
          iconBg="rgba(59,130,246,0.18)"
          value={formatDuration(kpis.avgDowntimeSeconds)}
          deltaLabel="per incident"
        />
      </div>

      <div className="card" style={{ padding: 24 }}>
        <div style={{ display: 'flex', gap: 12, marginBottom: 4 }}>
          <FilterDropdown value={terminal} onChange={setTerminal} options={terminalOptions} />
        </div>
      </div>

      <div className="card" style={{ padding: 0, marginTop: 16 }}>
        <TerminalFailuresTable incidents={filteredIncidents} />
      </div>
    </div>
  );
}
