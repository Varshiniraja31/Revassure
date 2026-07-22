import { formatKr, formatDateTime, formatDuration, shortTerminal } from '../format';

export default function TerminalFailuresTable({ incidents }) {
  if (!incidents || incidents.length === 0) {
    return <div className="empty-note">No terminal failures detected in this range/filter.</div>;
  }

  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="data-table">
        <thead>
          <tr>
            <th>Terminal ID</th>
            <th>Failure Start</th>
            <th>Duration</th>
            <th>Expected Sales</th>
            <th>Actual Sales</th>
            <th>Est. Loss</th>
          </tr>
        </thead>
        <tbody>
          {incidents.map((inc, i) => (
            <tr key={`${inc.terminalId}-${inc.failureStart}-${i}`}>
              <td title={inc.terminalId}>
                <b>{shortTerminal(inc.terminalId)}</b>
                {inc.currentlyDown && (
                  <span
                    style={{
                      marginLeft: 8,
                      fontSize: 11,
                      fontWeight: 700,
                      color: '#f04a5c',
                      background: 'rgba(240,74,92,0.15)',
                      padding: '2px 8px',
                      borderRadius: 10,
                    }}
                  >
                    DOWN NOW
                  </span>
                )}
              </td>
              <td>{formatDateTime(inc.failureStart)}</td>
              <td>{formatDuration(inc.durationSeconds)}</td>
              <td>{formatKr(inc.expectedSales)}</td>
              <td>{formatKr(inc.actualSales)}</td>
              <td style={{ color: '#f04a5c', fontWeight: 700 }}>{formatKr(inc.estLoss)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
