import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip } from 'recharts';
import { formatDay } from '../format';

export default function QualityTrendLine({ data }) {
  if (!data || data.length === 0) {
    return <div className="empty-note">No data-quality readings in this range.</div>;
  }

  return (
    <ResponsiveContainer width="100%" height={140}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <XAxis dataKey="day" tickFormatter={formatDay} stroke="#8a94a8" fontSize={11} tickLine={false} axisLine={false} />
        <YAxis domain={[0, 100]} stroke="#8a94a8" fontSize={11} tickLine={false} axisLine={false} width={28} />
        <Tooltip
          contentStyle={{ background: '#121b2e', border: '1px solid #1f2c45', borderRadius: 8, fontSize: 12 }}
          labelFormatter={formatDay}
          formatter={(v) => `${v}%`}
        />
        <Line type="monotone" dataKey="score" stroke="#29c6c9" strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
