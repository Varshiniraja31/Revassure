import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';

const COLORS = ['#3b82f6', '#8b6bf2', '#29c6c9', '#22c55e', '#5b6478'];

export default function CardBrandDonut({ data }) {
  const total = data.reduce((s, d) => s + d.totalAmount, 0);
  if (total === 0) {
    return <div className="empty-note">No completed card payments in this range.</div>;
  }

  const withPct = data.map((d) => ({ ...d, pct: (d.totalAmount / total) * 100 }));

  return (
    <div className="donut-row">
      <ResponsiveContainer width={110} height={110}>
        <PieChart>
          <Pie data={withPct} dataKey="totalAmount" nameKey="brand" innerRadius={32} outerRadius={50} paddingAngle={2}>
            {withPct.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} stroke="none" />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="legend-list">
        {withPct.map((d, i) => (
          <div className="legend-row" key={d.brand}>
            <span className="legend-swatch" style={{ background: COLORS[i % COLORS.length] }} />
            <span className="label">{d.brand}</span>
            <span className="value">{d.pct.toFixed(0)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
