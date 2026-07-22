import { useEffect, useMemo, useState } from 'react';
import Topbar from '../components/Topbar';
import KpiCard from '../components/KpiCard';
import FilterDropdown from '../components/FilterDropdown';
import { presetToRange } from '../components/RangePresetBar';
import TerminalRiskTable from '../components/TerminalRiskTable';
import RiskDistributionBar from '../components/RiskDistributionBar';
import { fetchTerminalRisk } from '../api/terminalRisk';
import { formatKr } from '../format';

const BUCKET_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'High', label: 'High (≥66)' },
  { value: 'Medium', label: 'Medium (33-65)' },
  { value: 'Low', label: 'Low (<33)' },
];

export default function TerminalRisk() {
  const [preset, setPreset] = useState('full');
  const [bucket, setBucket] = useState('all');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setData(null);
    setError(null);
    const { from, to } = presetToRange(preset);
    fetchTerminalRisk(from, to)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [preset]);

  const filteredTerminals = useMemo(() => {
    if (!data) return [];
    return data.terminals.filter((t) => bucket === 'all' || t.bucket === bucket);
  }, [data, bucket]);

  if (error) {
    return <div className="main loading-note">Failed to load terminal risk: {error}</div>;
  }
  if (!data) {
    return <div className="main loading-note">Loading real transaction data…</div>;
  }

  const { kpis, riskDistribution, range } = data;

  return (
    <div className="main">
      <Topbar from={range.from} to={range.to} crumb="Terminal Risk" preset={preset} onPresetChange={setPreset} />

      <div className="page-title">Terminal Revenue Risk Scoring</div>
      <div className="page-subtitle">Terminals ranked by composite financial risk score — computed from real transaction data</div>

      <div className="kpi-row" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <KpiCard
          label="High-Risk Terminals"
          icon="🖥"
          iconBg="rgba(240,74,92,0.18)"
          value={kpis.highRiskCount.toLocaleString()}
          deltaLabel={`of ${data.meta.terminalCount} terminals`}
        />
        <KpiCard
          label="Revenue at Risk"
          icon="⚠"
          iconBg="rgba(240,74,92,0.18)"
          value={formatKr(kpis.revenueAtRisk)}
          deltaLabel="from high-risk terminals"
        />
        <KpiCard label="Avg Risk Score" icon="📊" iconBg="rgba(59,130,246,0.18)" value={kpis.avgRiskScore} deltaLabel="lower is better" />
      </div>

      <div className="grid-2col" style={{ gridTemplateColumns: '2fr 1fr' }}>
        <div className="card">
          <div className="panel-title-row">
            <div style={{ display: 'flex', gap: 12 }}>
              <FilterDropdown value={bucket} onChange={setBucket} options={BUCKET_OPTIONS} />
            </div>
          </div>
          <TerminalRiskTable terminals={filteredTerminals} />
        </div>
        <div className="card">
          <div className="panel-title-row">
            <div className="panel-title">Risk Distribution</div>
          </div>
          <RiskDistributionBar data={riskDistribution} />
        </div>
      </div>
    </div>
  );
}
