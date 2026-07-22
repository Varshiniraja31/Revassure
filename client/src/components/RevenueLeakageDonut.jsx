import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import { formatKr } from '../format';

const COLORS = ['#f04a5c', '#f2b035', '#8b6bf2', '#5b6478'];

export default function RevenueLeakageDonut({ data }) {
  const total = data.reduce((s, d) => s + d.amount, 0);
  if (total === 0) {
    return <div className="empty-note">No revenue leakage detected in this range.</div>;
  }

  const withPct = data.map((d) => ({ ...d, pct: (d.amount / total) * 100 }));

  return (
    <div className="donut-row">
      <ResponsiveContainer width={110} height={110}>
        <PieChart>
          <Pie data={withPct} dataKey="amount" nameKey="category" innerRadius={32} outerRadius={50} paddingAngle={2}>
            {withPct.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} stroke="none" />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="legend-list">
        {withPct.map((d, i) => (
          <div className="legend-row" key={d.category}>
            <span className="legend-swatch" style={{ background: COLORS[i % COLORS.length] }} />
            <span className="label">{d.category}</span>
            <span className="value">{d.pct.toFixed(0)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
