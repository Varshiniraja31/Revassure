import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell, Tooltip } from 'recharts';
import { formatKr } from '../format';

export default function RevenueByHourBar({ data }) {
  if (!data || data.every((d) => d.total === 0)) {
    return <div className="empty-note">No hourly revenue data in this range.</div>;
  }

  const maxTotal = Math.max(...data.map((d) => d.total));

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <XAxis
          dataKey="label"
          stroke="#8a94a8"
          fontSize={11}
          tickLine={false}
          axisLine={false}
          interval={2}
          tickFormatter={(v) => v.replace(':00', '')}
        />
        <YAxis
          stroke="#8a94a8"
          fontSize={12}
          tickLine={false}
          axisLine={false}
          tickFormatter={(v) => formatKr(v, { compact: true })}
          width={60}
        />
        <Tooltip
          contentStyle={{ background: '#121b2e', border: '1px solid #1f2c45', borderRadius: 8, fontSize: 12 }}
          formatter={(v) => formatKr(v)}
        />
        <Bar dataKey="total" radius={[4, 4, 0, 0]} maxBarSize={28}>
          {data.map((d) => (
            <Cell key={d.hour} fill={d.total === maxTotal ? '#22c55e' : '#3b82f6'} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
