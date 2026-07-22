import { useEffect, useMemo, useState } from 'react';
import Topbar from '../components/Topbar';
import KpiCard from '../components/KpiCard';
import { presetToRange } from '../components/RangePresetBar';
import FilterDropdown from '../components/FilterDropdown';
import DataQualityTable from '../components/DataQualityTable';
import QualityTrendLine from '../components/QualityTrendLine';
import { fetchDataQuality } from '../api/dataQuality';
import { formatPct } from '../format';

const SEVERITY_OPTIONS = [
  { value: 'all', label: 'All Severities' },
  { value: 'Critical', label: 'Critical' },
  { value: 'High', label: 'High' },
  { value: 'Medium', label: 'Medium' },
  { value: 'Low', label: 'Low' },
];

export default function DataQuality() {
  const [preset, setPreset] = useState('full');
  const [severity, setSeverity] = useState('all');
  const [source, setSource] = useState('all');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setData(null);
    setError(null);
    const { from, to } = presetToRange(preset);
    fetchDataQuality(from, to)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [preset]);

  const sourceOptions = useMemo(() => {
    if (!data) return [{ value: 'all', label: 'All Sources' }];
    const sources = [...new Set(data.issues.map((i) => i.source))];
    return [{ value: 'all', label: 'All Sources' }, ...sources.map((s) => ({ value: s, label: s }))];
  }, [data]);

  const filteredIssues = useMemo(() => {
    if (!data) return [];
    return data.issues.filter((i) => (severity === 'all' || i.severity === severity) && (source === 'all' || i.source === source));
  }, [data, severity, source]);

  if (error) {
    return <div className="main loading-note">Failed to load data quality: {error}</div>;
  }
  if (!data) {
    return <div className="main loading-note">Loading real transaction data…</div>;
  }

  const { kpis, range, trend } = data;

  return (
    <div className="main">
      <Topbar from={range.from} to={range.to} crumb="Data Quality" preset={preset} onPresetChange={setPreset} />

      <div className="page-title">Data Quality Assessment</div>
      <div className="page-subtitle">Data integrity scoring and issue tracking across all sources — computed from real transaction data</div>

      <div className="kpi-row" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
        <KpiCard
          label="Quality Score"
          icon="🛡"
          iconBg="rgba(34,197,94,0.18)"
          value={formatPct(kpis.qualityScore, 1)}
          deltaLabel="across orders, payments &amp; terminal events"
        />
        <KpiCard
          label="Missing Values"
          icon="❓"
          iconBg="rgba(242,176,53,0.18)"
          value={kpis.missingValues.toLocaleString()}
          deltaLabel="records"
        />
        <KpiCard
          label="Invalid Records"
          icon="⚠"
          iconBg="rgba(240,74,92,0.18)"
          value={kpis.invalidRecords.toLocaleString()}
          deltaLabel="format/range errors"
        />
        <KpiCard
          label="Duplicate Records"
          icon="⧉"
          iconBg="rgba(240,74,92,0.18)"
          value={kpis.duplicateRecords.toLocaleString()}
          deltaLabel="duplicate status-log rows"
        />
      </div>

      <div className="grid-2col" style={{ gridTemplateColumns: '3fr 2fr', alignItems: 'start' }}>
        <div className="card">
          <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
            <FilterDropdown value={severity} onChange={setSeverity} options={SEVERITY_OPTIONS} />
            <FilterDropdown value={source} onChange={setSource} options={sourceOptions} />
          </div>
          <DataQualityTable issues={filteredIssues} />
        </div>
        <div className="card">
          <div className="panel-title-row">
            <div className="panel-title">Quality Score Trend</div>
          </div>
          <QualityTrendLine data={trend} />
        </div>
      </div>
    </div>
  );
}
