// Amounts in the source data are stored in øre (1/100 kr), currency code 208 = DKK.
export function formatKr(amountOre, { compact = false } = {}) {
  const kr = (amountOre || 0) / 100;
  if (compact) {
    if (Math.abs(kr) >= 1_000_000) return `${(kr / 1_000_000).toFixed(2)}M kr`;
    if (Math.abs(kr) >= 1_000) return `${(kr / 1_000).toFixed(1)}K kr`;
    return `${Math.round(kr)} kr`;
  }
  return `${Math.round(kr).toLocaleString('en-DK')} kr`;
}

export function formatPct(value, digits = 1) {
  if (value === null || value === undefined) return '—';
  return `${value.toFixed(digits)}%`;
}

export function shortTerminal(id) {
  return id ? `TRM-${id.slice(0, 6).toUpperCase()}` : 'UNKNOWN';
}

export function formatDay(dayIso) {
  const d = new Date(dayIso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function formatDateTime(iso) {
  const d = new Date(iso);
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const time = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' });
  return `${date}, ${time}`;
}

export function formatDuration(totalSeconds) {
  // Round to the nearest minute first, then split — rounding the minutes
  // remainder independently of the floored hours can carry over to "60m".
  const totalMinutes = Math.round(totalSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  return `${hours}h ${minutes.toString().padStart(2, '0')}m`;
}

// This is a historical, not live, dataset — "ago" is always relative to the
// end of the requested range, not the real current time.
export function formatAgoRelativeTo(iso, referenceIso) {
  const seconds = (new Date(referenceIso) - new Date(iso)) / 1000;
  return `${formatDuration(seconds)} ago`;
}
