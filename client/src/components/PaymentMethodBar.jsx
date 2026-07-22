import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip } from 'recharts';

export default function PaymentMethodBar({ data }) {
  if (!data || data.length === 0) {
    return <div className="empty-note">No entry-mode data in this range.</div>;
  }

  return (
    <ResponsiveContainer width="100%" height={Math.max(160, data.length * 56)}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 4 }}>
        <XAxis type="number" stroke="#8a94a8" fontSize={12} tickLine={false} axisLine={false} />
        <YAxis type="category" dataKey="method" stroke="#8a94a8" fontSize={12} tickLine={false} axisLine={false} width={100} />
        <Tooltip
          contentStyle={{ background: '#121b2e', border: '1px solid #1f2c45', borderRadius: 8, fontSize: 12 }}
          formatter={(v) => v.toLocaleString()}
        />
        <Bar dataKey="count" fill="#8b6bf2" radius={[0, 6, 6, 0]} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}
