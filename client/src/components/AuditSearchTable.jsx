import StatusBadge from './StatusBadge';
import { formatKr, formatDateTime, shortTerminal } from '../format';

export default function AuditSearchTable({ results }) {
  if (!results || results.length === 0) {
    return <div className="empty-note">No transactions match this search/filter.</div>;
  }

  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="data-table">
        <thead>
          <tr>
            <th>Order ID</th>
            <th>Terminal</th>
            <th>Amount</th>
            <th>Date / Time</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {results.map((r) => (
            <tr key={r.orderId}>
              <td>
                <b>{r.orderId.slice(0, 8)}…</b>
              </td>
              <td title={r.terminalId}>{shortTerminal(r.terminalId)}</td>
              <td>{formatKr(r.amount)}</td>
              <td>{formatDateTime(r.createdAt)}</td>
              <td>
                <StatusBadge status={r.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
