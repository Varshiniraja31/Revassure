import { useEffect, useMemo, useState } from 'react';
import Topbar from '../components/Topbar';
import KpiCard from '../components/KpiCard';
import { presetToRange } from '../components/RangePresetBar';
import CardBrandDonut from '../components/CardBrandDonut';
import PaymentMethodBar from '../components/PaymentMethodBar';
import DailyVolumeStackedBar from '../components/DailyVolumeStackedBar';
import { fetchCardBrands } from '../api/cardBrands';
import { formatPct } from '../format';

export default function CardBrands() {
  const [preset, setPreset] = useState('full');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setData(null);
    setError(null);
    const { from, to } = presetToRange(preset);
    fetchCardBrands(from, to)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [preset]);

  const brands = useMemo(() => {
    if (!data) return [];
    return [...new Set(data.dailyVolumeByCardBrand.flatMap((d) => Object.keys(d).filter((k) => k !== 'day')))];
  }, [data]);

  if (error) {
    return <div className="main loading-note">Failed to load card brands: {error}</div>;
  }
  if (!data) {
    return <div className="main loading-note">Loading real transaction data…</div>;
  }

  const { kpis, cardBrandMix, paymentMethodMix, dailyVolumeByCardBrand, range } = data;

  return (
    <div className="main">
      <Topbar from={range.from} to={range.to} crumb="Card Brands" preset={preset} onPresetChange={setPreset} />

      <div className="page-title">Card Brand &amp; Payment Method Analysis</div>
      <div className="page-subtitle">Payment mix breakdown and processing fee analysis — computed from real transaction data</div>

      <div className="kpi-row" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <KpiCard
          label="Top Card Brand"
          icon="💳"
          iconBg="rgba(59,130,246,0.18)"
          value={kpis.topCardBrand}
          deltaLabel={`${formatPct(kpis.topCardBrandPct)} of all transactions`}
        />
        <KpiCard
          label="Contactless Mix"
          icon="📶"
          iconBg="rgba(34,197,94,0.18)"
          value={formatPct(kpis.contactlessMixPct)}
          deltaLabel="of classifiable transactions"
        />
        <KpiCard
          label="Avg Processing Fee"
          icon="💰"
          iconBg="rgba(139,107,242,0.18)"
          value={formatPct(kpis.avgProcessingFeePct, 2)}
          deltaLabel="blended, this merchant's domestic schedule"
        />
      </div>

      <div className="grid-2col" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <div className="card">
          <div className="panel-title-row">
            <div className="panel-title">Card Brand Mix</div>
          </div>
          <CardBrandDonut data={cardBrandMix} />
        </div>
        <div className="card">
          <div className="panel-title-row">
            <div className="panel-title">Payment Method Volume</div>
          </div>
          <PaymentMethodBar data={paymentMethodMix} />
        </div>
      </div>

      <div className="card">
        <div className="panel-title-row">
          <div className="panel-title">Daily Volume by Card Brand</div>
        </div>
        <DailyVolumeStackedBar data={dailyVolumeByCardBrand} brands={brands} />
      </div>
    </div>
  );
}
