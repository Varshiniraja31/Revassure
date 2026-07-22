export default function FilterDropdown({ value, onChange, options }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="card"
      style={{ padding: '10px 14px', color: 'var(--text)', fontSize: 13, cursor: 'pointer' }}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value} style={{ background: '#121b2e' }}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}
