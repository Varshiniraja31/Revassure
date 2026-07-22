import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell } from 'recharts';

const COLORS = { Low: '#22c55e', Medium: '#f2b035', High: '#f04a5c' };

export default function TerminalRiskBar({ buckets }) {
  const data = ['Low', 'Medium', 'High'].map((k) => ({ bucket: k, count: buckets[k] || 0 }));
  const allZero = data.every((d) => d.count === 0);
  if (allZero) {
    return <div className="empty-note">No terminals scored in this range.</div>;
  }

  return (
    <ResponsiveContainer width="100%" height={140}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <XAxis dataKey="bucket" stroke="#8a94a8" fontSize={12} tickLine={false} axisLine={false} />
        <YAxis stroke="#8a94a8" fontSize={12} tickLine={false} axisLine={false} width={28} />
        <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={48}>
          {data.map((d) => (
            <Cell key={d.bucket} fill={COLORS[d.bucket]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
