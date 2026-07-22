import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell, Tooltip } from 'recharts';

const BIN_COLORS = ['#22c55e', '#22c55e', '#f2b035', '#f04a5c', '#f04a5c'];

export default function RiskDistributionBar({ data }) {
  if (!data || data.every((d) => d.count === 0)) {
    return <div className="empty-note">No terminals scored in this range.</div>;
  }

  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <XAxis dataKey="label" stroke="#8a94a8" fontSize={12} tickLine={false} axisLine={false} />
        <YAxis stroke="#8a94a8" fontSize={12} tickLine={false} axisLine={false} width={32} />
        <Tooltip contentStyle={{ background: '#121b2e', border: '1px solid #1f2c45', borderRadius: 8, fontSize: 12 }} />
        <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={56}>
          {data.map((d, i) => (
            <Cell key={d.label} fill={BIN_COLORS[i % BIN_COLORS.length]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
