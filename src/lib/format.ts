/**
 * Pure date, time, and currency formatting utilities for SkillSwap UI.
 */

export function formatSlotDateTime(timestamp: number): string {
  const date = new Date(timestamp);
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatTimeRange(startTime: number, durationMin: number): string {
  const start = new Date(startTime);
  const end = new Date(startTime + durationMin * 60_000);
  const dayPart = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(start);
  const timeFmt = new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${dayPart}, ${timeFmt.format(start)} – ${timeFmt.format(end)}`;
}

export function formatLedgerTimestamp(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

export function formatRelativeTime(timestamp: number, now: number = Date.now()): string {
  const diffMs = timestamp - now;
  const absMin = Math.round(Math.abs(diffMs) / 60_000);

  if (absMin < 1) {
    return diffMs >= 0 ? 'Starting now' : 'Just started';
  }
  if (absMin < 60) {
    return diffMs >= 0 ? `In ${absMin} min` : `Started ${absMin} min ago`;
  }
  const absHours = Math.round((absMin / 60) * 10) / 10;
  if (absHours < 48) {
    const label = absHours === 1 ? '1 hr' : `${absHours} hrs`;
    return diffMs >= 0 ? `In ${label}` : `${label} ago`;
  }
  const absDays = Math.round(absHours / 24);
  const dayLabel = absDays === 1 ? '1 day' : `${absDays} days`;
  return diffMs >= 0 ? `In ${dayLabel}` : `${dayLabel} ago`;
}

/** Convert a Unix timestamp (ms) into the `YYYY-MM-DDTHH:mm` format required by datetime-local inputs. */
export function toDateTimeLocalValue(timestamp: number): string {
  const d = new Date(timestamp);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatDayHeading(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  }).format(new Date(timestamp));
}
