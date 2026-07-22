const STYLES = {
  Flagged: { bg: 'rgba(240,74,92,0.15)', color: '#f04a5c' },
  Pending: { bg: 'rgba(242,176,53,0.15)', color: '#f2b035' },
  Resolved: { bg: 'rgba(34,197,94,0.15)', color: '#22c55e' },
  High: { bg: 'rgba(240,74,92,0.15)', color: '#f04a5c' },
  Medium: { bg: 'rgba(242,176,53,0.15)', color: '#f2b035' },
  Low: { bg: 'rgba(34,197,94,0.15)', color: '#22c55e' },
};

export default function StatusBadge({ status }) {
  const style = STYLES[status] || STYLES.Pending;
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '4px 12px',
        borderRadius: 20,
        fontSize: 12.5,
        fontWeight: 600,
        background: style.bg,
        color: style.color,
      }}
    >
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: style.color }} />
      {status}
    </span>
  );
}
