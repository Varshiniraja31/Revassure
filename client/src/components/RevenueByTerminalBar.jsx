import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip } from 'recharts';
import { formatKr, shortTerminal } from '../format';

export default function RevenueByTerminalBar({ data }) {
  if (!data || data.length === 0) {
    return <div className="empty-note">No terminal revenue data in this range.</div>;
  }

  const chartData = data.map((d) => ({ ...d, label: shortTerminal(d.terminalId) }));

  return (
    <ResponsiveContainer width="100%" height={Math.max(220, chartData.length * 44)}>
      <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 4 }}>
        <XAxis
          type="number"
          stroke="#8a94a8"
          fontSize={12}
          tickLine={false}
          axisLine={false}
          tickFormatter={(v) => formatKr(v, { compact: true })}
        />
        <YAxis type="category" dataKey="label" stroke="#8a94a8" fontSize={12} tickLine={false} axisLine={false} width={90} />
        <Tooltip
          contentStyle={{ background: '#121b2e', border: '1px solid #1f2c45', borderRadius: 8, fontSize: 12 }}
          formatter={(v) => formatKr(v)}
        />
        <Bar dataKey="total" fill="#3b82f6" radius={[0, 6, 6, 0]} maxBarSize={22} />
      </BarChart>
    </ResponsiveContainer>
  );
}
