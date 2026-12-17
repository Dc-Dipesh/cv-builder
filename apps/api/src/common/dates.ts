/** Today's calendar date (YYYY-MM-DD) in a time zone. */
export function todayIn(timeZone: string, now = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** A DATE column arrives as midnight UTC. */
export function toCalendarDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function fromCalendarDate(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

/** First day of the month `months` before the one containing `date`. */
export function startOfMonth(date: string, months = 0): string {
  const [year = 0, month = 1] = date.split('-').map(Number);
  return toCalendarDate(new Date(Date.UTC(year, month - 1 - months, 1)));
}
