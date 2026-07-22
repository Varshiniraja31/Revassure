import { useEffect, useState } from 'react';
import Topbar from '../components/Topbar';
import KpiCard from '../components/KpiCard';
import SimpleRevenueTrend from '../components/SimpleRevenueTrend';
import RevenueByHourBar from '../components/RevenueByHourBar';
import RevenueByTerminalBar from '../components/RevenueByTerminalBar';
import { presetToRange } from '../components/RangePresetBar';
import { fetchRevenueAnalytics } from '../api/revenueAnalytics';
import { formatKr, formatPct } from '../format';

export default function RevenueAnalytics() {
  const [preset, setPreset] = useState('full');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setData(null);
    setError(null);
    const { from, to } = presetToRange(preset);
    fetchRevenueAnalytics(from, to)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [preset]);

  if (error) {
    return <div className="main loading-note">Failed to load revenue analytics: {error}</div>;
  }
  if (!data) {
    return <div className="main loading-note">Loading real transaction data…</div>;
  }

  const { kpis, revenueTrend, revenueByHour, revenueByTerminal, range } = data;

  return (
    <div className="main">
      <Topbar from={range.from} to={range.to} crumb="Revenue Analytics" preset={preset} onPresetChange={setPreset} />

      <div className="page-title">Revenue &amp; Business Analytics</div>
      <div className="page-subtitle">Revenue trends, growth rates, and terminal breakdowns — computed from real transaction data</div>

      <div className="kpi-row" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
        <KpiCard
          label="Total Revenue"
          icon="📈"
          iconBg="rgba(59,130,246,0.18)"
          value={formatKr(kpis.totalRevenue)}
          deltaLabel={kpis.totalRevenuePctChange != null ? `${formatPct(kpis.totalRevenuePctChange)} vs prior period` : 'no prior data'}
          deltaDirection={kpis.totalRevenuePctChange >= 0 ? 'up' : 'down'}
        />
        <KpiCard
          label="Avg Order Value"
          icon="💳"
          iconBg="rgba(139,107,242,0.18)"
          value={formatKr(kpis.avgOrderValue)}
          deltaLabel="per completed payment"
        />
        <KpiCard label="Peak Hour" icon="🕗" iconBg="rgba(242,176,53,0.18)" value={kpis.peakHour} deltaLabel="highest revenue hour" />
        <KpiCard
          label="Revenue Growth"
          icon="📊"
          iconBg="rgba(34,197,94,0.18)"
          value={kpis.revenueGrowthPct != null ? formatPct(kpis.revenueGrowthPct) : '—'}
          deltaLabel="vs prior period"
          deltaDirection={kpis.revenueGrowthPct >= 0 ? 'up' : 'down'}
        />
      </div>

      <div className="grid-2col" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <div className="card">
          <div className="panel-title-row">
            <div className="panel-title">Revenue Trend</div>
          </div>
          <SimpleRevenueTrend data={revenueTrend} />
        </div>
        <div className="card">
          <div className="panel-title-row">
            <div className="panel-title">Revenue by Hour of Day</div>
          </div>
          <RevenueByHourBar data={revenueByHour} />
        </div>
      </div>

      <div className="card">
        <div className="panel-title-row">
          <div className="panel-title">Revenue by Terminal</div>
        </div>
        <RevenueByTerminalBar data={revenueByTerminal} />
      </div>
    </div>
  );
}
