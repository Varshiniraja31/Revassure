import StatusBadge from './StatusBadge';
import { formatKr, shortTerminal } from '../format';

export default function DuplicatePaymentsTable({ groups }) {
  if (!groups || groups.length === 0) {
    return <div className="empty-note">No duplicate payments detected in this range/filter.</div>;
  }

  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="data-table">
        <thead>
          <tr>
            <th>Order ID</th>
            <th>Terminal</th>
            <th>Amount</th>
            <th>Dup. Count</th>
            <th>Confidence</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => (
            <tr key={g.orderId}>
              <td>
                <b>{g.orderId.slice(0, 8)}…</b>
              </td>
              <td title={g.terminalId}>{shortTerminal(g.terminalId)}</td>
              <td>{formatKr(g.amount)}</td>
              <td>{g.dupCount}</td>
              <td>{g.confidence}%</td>
              <td>
                <StatusBadge status={g.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
