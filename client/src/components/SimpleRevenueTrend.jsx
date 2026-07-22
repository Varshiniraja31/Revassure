import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { formatKr, formatDay } from '../format';

export default function SimpleRevenueTrend({ data }) {
  if (!data || data.length === 0) {
    return <div className="empty-note">No revenue data in this range.</div>;
  }

  return (
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="simpleActualFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#1f2c45" vertical={false} />
        <XAxis dataKey="day" tickFormatter={formatDay} stroke="#8a94a8" fontSize={12} tickLine={false} axisLine={false} />
        <YAxis
          stroke="#8a94a8"
          fontSize={12}
          tickLine={false}
          axisLine={false}
          tickFormatter={(v) => formatKr(v, { compact: true })}
          width={70}
        />
        <Tooltip
          contentStyle={{ background: '#121b2e', border: '1px solid #1f2c45', borderRadius: 8, fontSize: 12 }}
          labelFormatter={formatDay}
          formatter={(v) => formatKr(v)}
        />
        <Area type="monotone" dataKey="actual" name="Revenue" stroke="#3b82f6" fill="url(#simpleActualFill)" strokeWidth={2} dot={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
