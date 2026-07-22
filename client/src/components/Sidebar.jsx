import { NavLink } from 'react-router-dom';

const NAV_ITEMS = [
  { key: 'overview', label: 'Overview', icon: '▦', path: '/' },
  { key: 'revenue-analytics', label: 'Revenue Analytics', icon: '📈', path: '/revenue-analytics' },
  { key: 'duplicate-payments', label: 'Duplicate Payments', icon: '⧉', path: '/duplicate-payments' },
  { key: 'terminal-risk', label: 'Terminal Risk', icon: '🖥', path: '/terminal-risk' },
  { key: 'terminal-failures', label: 'Terminal Failures', icon: '⚠', path: '/terminal-failures' },
  { key: 'missed-revenue', label: 'Missed Revenue', icon: '〜', path: '/missed-revenue' },
  { key: 'card-brands', label: 'Card Brands', icon: '💳', path: '/card-brands' },
  { key: 'audit-disputes', label: 'Audit & Disputes', icon: '📄', path: '/audit-disputes' },
  { key: 'data-quality', label: 'Data Quality', icon: '🛡', path: '/data-quality' },
];

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <span className="logo-dot">📈</span>
        RevAssure
      </div>
      <nav>
        {NAV_ITEMS.map((item) =>
          item.path ? (
            <NavLink
              key={item.key}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              {({ isActive }) => (
                <>
                  <span>{item.icon}</span>
                  <span>{item.label}</span>
                  {isActive && <span className="dot" />}
                </>
              )}
            </NavLink>
          ) : (
            <div key={item.key} className="nav-item">
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </div>
          )
        )}
      </nav>
    </aside>
  );
}
