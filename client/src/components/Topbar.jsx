import { PRESETS } from './RangePresetBar';

export default function Topbar({ from, to, crumb = 'Overview', preset, onPresetChange }) {
  // The range boundaries are date-only in intent (e.g. "Jul 9 end of day UTC");
  // formatting in the browser's local zone can roll that over to the next
  // calendar day, so format in UTC explicitly.
  const fmt = (iso) =>
    new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

  return (
    <div className="topbar">
      <div className="breadcrumb">
        RevAssure <span style={{ margin: '0 6px' }}>›</span> <b>{crumb}</b>
      </div>
      {preset !== undefined && onPresetChange ? (
        <select value={preset} onChange={(e) => onPresetChange(e.target.value)} className="date-range-pill">
          {PRESETS.map((p) => (
            <option key={p.key} value={p.key} style={{ background: '#121b2e' }}>
              {p.label}
            </option>
          ))}
        </select>
      ) : (
        <div className="date-range-pill">
          {fmt(from)} – {fmt(to)} ▾
        </div>
      )}
    </div>
  );
}
