const UTC_PLUS_7_MS = 7 * 60 * 60 * 1000;

export const PROJECT_CARD_ACCENTS = [
  {
    key: 'blue',
    borderClass: 'border-l-blue-500',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
  },
  {
    key: 'emerald',
    borderClass: 'border-l-emerald-500',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
  },
  {
    key: 'amber',
    borderClass: 'border-l-amber-500',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
  },
  {
    key: 'purple',
    borderClass: 'border-l-purple-500',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
  },
];

export function getProjectCardAccent(index = 0) {
  const safeIndex = Math.max(0, Number(index) || 0);
  return PROJECT_CARD_ACCENTS[safeIndex % PROJECT_CARD_ACCENTS.length];
}

export function computeChartScale(weeks = [], tickCount = 5) {
  const intervals = Math.max(1, (Number(tickCount) || 5) - 1);
  let maxVal = 0;

  if (Array.isArray(weeks)) {
    for (const w of weeks) {
      const created = Math.max(0, Number(w?.created) || 0);
      const completed = Math.max(0, Number(w?.completed) || 0);
      if (created > maxVal) maxVal = created;
      if (completed > maxVal) maxVal = completed;
    }
  }

  let step = 2;
  if (maxVal > 0) {
    const rawStep = Math.ceil(maxVal / intervals);
    if (rawStep <= 1) step = 1;
    else if (rawStep <= 2) step = 2;
    else if (rawStep <= 5) step = 5;
    else if (rawStep <= 8) step = 8;
    else if (rawStep <= 10) step = 10;
    else {
      const magnitude = 10 ** Math.floor(Math.log10(rawStep));
      const normalized = rawStep / magnitude;
      if (normalized <= 2) step = 2 * magnitude;
      else if (normalized <= 5) step = 5 * magnitude;
      else step = 10 * magnitude;
    }
  }

  const yMax = Math.max(intervals * step, 4);
  const yTicks = [];
  for (let i = intervals; i >= 0; i -= 1) {
    yTicks.push(i * step);
  }

  return { yMax, yTicks, step };
}

export function formatApprovalTimestamp(isoStr) {
  if (!isoStr) return '—';
  const date = isoStr instanceof Date ? isoStr : new Date(isoStr);
  if (Number.isNaN(date.getTime())) return '—';
  const vnDate = new Date(date.getTime() + UTC_PLUS_7_MS);
  const hh = String(vnDate.getUTCHours()).padStart(2, '0');
  const min = String(vnDate.getUTCMinutes()).padStart(2, '0');
  const dd = String(vnDate.getUTCDate()).padStart(2, '0');
  const mm = String(vnDate.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = vnDate.getUTCFullYear();
  return `${hh}:${min} - ${dd}/${mm}/${yyyy}`;
}
