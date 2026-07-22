import { useEffect, useState } from 'react';
import Topbar from '../components/Topbar';
import KpiCard from '../components/KpiCard';
import RevenueTrendChart from '../components/RevenueTrendChart';
import TopIssuesList from '../components/TopIssuesList';
import RevenueLeakageDonut from '../components/RevenueLeakageDonut';
import CardBrandDonut from '../components/CardBrandDonut';
import TerminalRiskBar from '../components/TerminalRiskBar';
import QualityTrendLine from '../components/QualityTrendLine';
import { fetchOverview } from '../api/overview';
import { presetToRange } from '../components/RangePresetBar';
import { formatKr, formatPct } from '../format';

export default function Overview() {
  const [preset, setPreset] = useState('full');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setData(null);
    setError(null);
    const { from, to } = presetToRange(preset);
    fetchOverview(from, to)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [preset]);

  if (error) {
    return <div className="main loading-note">Failed to load overview: {error}</div>;
  }
  if (!data) {
    return <div className="main loading-note">Loading real transaction data…</div>;
  }

  const { kpis, revenueTrend, topIssues, revenueLeakage, cardBrandMix, terminalRisk, qualityTrend, range } = data;

  return (
    <div className="main">
      <Topbar from={range.from} to={range.to} preset={preset} onPresetChange={setPreset} />

      <div className="page-title">Overview Dashboard</div>
      <div className="page-subtitle">Cross-module KPIs and prioritized revenue issues — computed from real transaction data</div>

      <div className="kpi-row">
        <KpiCard
          label="Total Revenue"
          icon="📈"
          iconBg="rgba(59,130,246,0.18)"
          value={formatKr(kpis.totalRevenue)}
          deltaLabel={kpis.totalRevenuePctChange != null ? `${formatPct(kpis.totalRevenuePctChange)} vs prior period` : 'no prior data'}
          deltaDirection={kpis.totalRevenuePctChange >= 0 ? 'up' : 'down'}
        />
        <KpiCard
          label="Revenue at Risk"
          icon="⚠"
          iconBg="rgba(240,74,92,0.18)"
          value={formatKr(kpis.revenueAtRisk)}
          deltaLabel="active exposure"
        />
        <KpiCard
          label="Duplicate Payments"
          icon="⧉"
          iconBg="rgba(242,176,53,0.18)"
          value={kpis.duplicatePaymentsCount.toLocaleString()}
          deltaLabel="detected pairs"
        />
        <KpiCard
          label="High-Risk Terminals"
          icon="🖥"
          iconBg="rgba(139,107,242,0.18)"
          value={kpis.highRiskTerminalsCount.toLocaleString()}
          deltaLabel={`of ${data.meta.terminalCount} terminals`}
        />
        <KpiCard
          label="Data Quality"
          icon="🛡"
          iconBg="rgba(41,198,201,0.18)"
          value={formatPct(kpis.dataQualityScore, 0)}
          deltaLabel="records passing checks"
        />
      </div>

      <div className="grid-2col">
        <div className="card">
          <div className="panel-title-row">
            <div className="panel-title">Revenue vs Revenue Potential</div>
          </div>
          <RevenueTrendChart data={revenueTrend} />
        </div>
        <div className="card">
          <div className="panel-title-row">
            <div className="panel-title">Top Revenue Issues</div>
            <span className="live-badge">Live</span>
          </div>
          <TopIssuesList issues={topIssues} />
        </div>
      </div>

      <div className="grid-4col">
        <div className="card">
          <div className="panel-title-row">
            <div className="panel-title">Revenue Leakage</div>
          </div>
          <RevenueLeakageDonut data={revenueLeakage} />
        </div>
        <div className="card">
          <div className="panel-title-row">
            <div className="panel-title">Card Brand Mix</div>
          </div>
          <CardBrandDonut data={cardBrandMix} />
        </div>
        <div className="card">
          <div className="panel-title-row">
            <div className="panel-title">Terminal Risk</div>
          </div>
          <TerminalRiskBar buckets={terminalRisk.buckets} />
        </div>
        <div className="card">
          <div className="panel-title-row">
            <div className="panel-title">Quality Trend</div>
          </div>
          <QualityTrendLine data={qualityTrend} />
        </div>
      </div>
    </div>
  );
}
