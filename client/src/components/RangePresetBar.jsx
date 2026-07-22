const PRESETS = [
  { key: 'full', label: 'Full range (Jun 24 – Jul 9)', days: null },
  { key: '7d', label: 'Last 7 days', days: 7 },
  { key: '14d', label: 'Last 14 days', days: 14 },
];

// The dataset is a fixed historical export (not live), so "Last 7 days" means
// the 7 days ending at the dataset's own last day, not the real calendar today.
const DATASET_END = '2026-07-09T23:59:59.999Z';
const DATASET_START = '2026-06-24T00:00:00.000Z';

export function presetToRange(key) {
  const preset = PRESETS.find((p) => p.key === key) || PRESETS[0];
  if (!preset.days) return { from: DATASET_START, to: DATASET_END };
  const to = new Date(DATASET_END);
  const from = new Date(to.getTime() - preset.days * 86400000);
  return { from: from.toISOString(), to: to.toISOString() };
}

export { PRESETS };
