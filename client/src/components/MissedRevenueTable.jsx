import StatusBadge from './StatusBadge';
import { formatKr, shortTerminal, formatAgoRelativeTo } from '../format';

export default function MissedRevenueTable({ incidents, rangeTo }) {
  if (!incidents || incidents.length === 0) {
    return <div className="empty-note">No stockout patterns detected in this range/filter.</div>;
  }

  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="data-table">
        <thead>
          <tr>
            <th>Terminal</th>
            <th>Last Sale</th>
            <th>Baseline Rate</th>
            <th>Current Rate</th>
            <th>Est. Missed Revenue</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {incidents.map((inc, i) => (
            <tr key={`${inc.terminalId}-${inc.lastSaleAt}-${i}`}>
              <td title={inc.terminalId}>
                <b>{shortTerminal(inc.terminalId)}</b>
              </td>
              <td>{formatAgoRelativeTo(inc.lastSaleAt, rangeTo)}</td>
              <td>{formatKr(inc.baselineRatePerHour)}/hr</td>
              <td style={{ color: '#f04a5c' }}>{formatKr(inc.currentRatePerHour)}/hr</td>
              <td style={{ color: '#f04a5c', fontWeight: 700 }}>{formatKr(inc.estMissedRevenue)}</td>
              <td>
                <StatusBadge status={inc.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
