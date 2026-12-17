export function formatWhen(startsAt: string, endsAt: string): string {
  const date = startsAt.slice(0, 10);
  const start = startsAt.slice(11, 16);
  const end = endsAt.slice(11, 16);
  if (date.length !== 10 || start.length !== 5 || end.length !== 5) return `${startsAt} – ${endsAt}`;
  return `${date} · ${start}–${end}`;
}

export function todayInput(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function validateDate(value: string, label: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return `${label} must be YYYY-MM-DD.`;
  return null;
}

export function validateRange(date: string, start: string, end: string): string | null {
  const dateError = validateDate(date, 'Date');
  if (dateError) return dateError;
  if (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) return 'Time must be HH:mm.';
  if (!(start < end)) return 'The end time must be after the start time.';
  return null;
}

export function linesOf(value: string): string[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}
