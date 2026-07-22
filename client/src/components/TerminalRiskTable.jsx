import { shortTerminal } from '../format';

function riskScoreColor(score) {
  if (score >= 66) return '#f04a5c';
  if (score >= 33) return '#f2b035';
  return '#22c55e';
}

function successRateColor(pct) {
  if (pct == null) return 'var(--text-dim)';
  if (pct < 80) return '#f04a5c';
  if (pct < 90) return '#f2b035';
  return '#22c55e';
}

export default function TerminalRiskTable({ terminals }) {
  if (!terminals || terminals.length === 0) {
    return <div className="empty-note">No terminals match this filter.</div>;
  }

  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="data-table">
        <thead>
          <tr>
            <th>Terminal ID</th>
            <th>Success Rate</th>
            <th>Resp. Time</th>
            <th>Uptime</th>
            <th>Risk Score</th>
            <th>Rank</th>
          </tr>
        </thead>
        <tbody>
          {terminals.map((t) => (
            <tr key={t.terminalId}>
              <td title={t.terminalId}>
                <b>{shortTerminal(t.terminalId)}</b>
              </td>
              <td style={{ color: successRateColor(t.successRatePct), fontWeight: 600 }}>
                {t.successRatePct != null ? `${t.successRatePct}%` : '—'}
              </td>
              <td>{t.avgLatencyMs != null ? `${t.avgLatencyMs.toLocaleString()}ms` : '—'}</td>
              <td>{t.uptimePct}%</td>
              <td>
                <span
                  style={{
                    background: `${riskScoreColor(t.score)}26`,
                    color: riskScoreColor(t.score),
                    fontWeight: 700,
                    padding: '3px 10px',
                    borderRadius: 6,
                  }}
                >
                  {t.score}
                </span>
              </td>
              <td>#{t.rank}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
