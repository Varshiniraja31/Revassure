import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { formatDay } from '../format';

const BRAND_COLORS = {
  VISA: '#3b82f6',
  MASTERCARD: '#8b6bf2',
  OTHER: '#5b6478',
  VISA_DANKORT: '#29c6c9',
  JCB_DANKORT: '#f2b035',
  MAESTRO: '#22c55e',
  MASTERCARD_DANKORT: '#f04a5c',
  JCB: '#eab308',
  UNKNOWN: '#94a3b8',
};

export default function DailyVolumeStackedBar({ data, brands }) {
  if (!data || data.length === 0) {
    return <div className="empty-note">No daily volume data in this range.</div>;
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#1f2c45" vertical={false} />
        <XAxis dataKey="day" tickFormatter={formatDay} stroke="#8a94a8" fontSize={12} tickLine={false} axisLine={false} />
        <YAxis stroke="#8a94a8" fontSize={12} tickLine={false} axisLine={false} width={40} />
        <Tooltip contentStyle={{ background: '#121b2e', border: '1px solid #1f2c45', borderRadius: 8, fontSize: 12 }} />
        <Legend />
        {brands.map((brand) => (
          <Bar key={brand} dataKey={brand} stackId="brand" fill={BRAND_COLORS[brand] || '#8a94a8'} maxBarSize={36} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
