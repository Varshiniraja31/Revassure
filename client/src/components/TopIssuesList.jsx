import { formatKr } from '../format';

const ICONS = {
  duplicate_payment: { icon: '⧉', bg: 'rgba(139,107,242,0.18)' },
  terminal_downtime: { icon: '⚠', bg: 'rgba(240,74,92,0.18)' },
  missed_revenue: { icon: '〜', bg: 'rgba(242,176,53,0.18)' },
  terminal_risk: { icon: '🖥', bg: 'rgba(59,130,246,0.18)' },
  data_quality: { icon: '🛡', bg: 'rgba(41,198,201,0.18)' },
};

export default function TopIssuesList({ issues }) {
  if (!issues || issues.length === 0) {
    return <div className="empty-note">No revenue issues detected in this range.</div>;
  }

  return (
    <div className="issue-list">
      {issues.map((issue, i) => {
        const style = ICONS[issue.type] || ICONS.terminal_risk;
        return (
          <div className="issue-row" key={i}>
            <span className="issue-icon" style={{ background: style.bg }}>
              {style.icon}
            </span>
            <div className="issue-text">
              <div>{issue.title}</div>
              <div className="detail">{issue.detail}</div>
            </div>
            <div className="issue-amount">{formatKr(issue.amount)}</div>
          </div>
        );
      })}
    </div>
  );
}
