const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const dateTime = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
const calendarDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const month = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });

export const formatDate = (iso: string) => date.format(new Date(iso));
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));

/** For dates without a time, such as the day a payment was received. Never shifts by time zone. */
export const formatCalendarDate = (value: string) =>
  calendarDate.format(new Date(`${value}T00:00:00Z`));

/** "2026-03" to "Mar 2026". */
export const formatMonth = (value: string) => month.format(new Date(`${value}-01T00:00:00Z`));

/** Today in the person's own time zone, as YYYY-MM-DD. */
export function today(now = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function monthsAgo(count: number, now = new Date()): string {
  return today(new Date(now.getFullYear(), now.getMonth() - count, 1));
}
