export default function KpiCard({ label, icon, iconBg, value, deltaLabel, deltaDirection }) {
  return (
    <div className="card kpi-card">
      <div className="kpi-head">
        <span>{label}</span>
        <span className="kpi-icon" style={{ background: iconBg }}>
          {icon}
        </span>
      </div>
      <div className="kpi-value">{value}</div>
      {deltaLabel && (
        <div className="kpi-delta">
          <span className={deltaDirection === 'up' ? 'up' : deltaDirection === 'down' ? 'down' : ''}>
            {deltaDirection === 'up' ? '↗' : deltaDirection === 'down' ? '↘' : ''}
          </span>
          {deltaLabel}
        </div>
      )}
    </div>
  );
}
