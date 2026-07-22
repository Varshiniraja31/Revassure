import StatusBadge from './StatusBadge';

const SEVERITY_COLOR = {
  Critical: '#f04a5c',
  High: '#f2b035',
  Medium: '#f2b035',
  Low: '#22c55e',
};

export default function DataQualityTable({ issues }) {
  if (!issues || issues.length === 0) {
    return <div className="empty-note">No issues match this filter.</div>;
  }

  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="data-table">
        <thead>
          <tr>
            <th>Issue Type</th>
            <th>Affected Records</th>
            <th>Source</th>
            <th>Severity</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {issues.map((issue) => (
            <tr key={issue.issueType}>
              <td>
                <b>{issue.issueType}</b>
              </td>
              <td>{issue.affectedRecords.toLocaleString()}</td>
              <td style={{ color: 'var(--text-dim)' }}>{issue.source}</td>
              <td style={{ color: SEVERITY_COLOR[issue.severity], fontWeight: 700 }}>{issue.severity}</td>
              <td>
                <StatusBadge status={issue.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
