export function toUtcMidnight(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

const BUSINESS_TIME_ZONE = 'Africa/Cairo';
const businessDateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: BUSINESS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function businessDateOf(instant: Date): Date {
  const [year, month, day] = businessDateFormat.format(instant).split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function getUtcToday(): Date {
  return businessDateOf(new Date());
}

const MILLISECONDS_PER_DAY = 86_400_000;

export function differenceInUtcDays(later: Date, earlier: Date): number {
  return Math.round((toUtcMidnight(later).getTime() - toUtcMidnight(earlier).getTime()) / MILLISECONDS_PER_DAY);
}

export function addUtcDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

export function startOfUtcMonth(date: Date, monthsToAdd = 0): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + monthsToAdd, 1));
}

export function daysInUtcMonth(monthStart: Date): number {
  return new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 0)).getUTCDate();
}

export function addUtcMonthsClamped(anchor: Date, monthsToAdd: number): Date {
  const targetMonthStart = startOfUtcMonth(anchor, monthsToAdd);
  const targetDay = Math.min(anchor.getUTCDate(), daysInUtcMonth(targetMonthStart));
  return new Date(Date.UTC(targetMonthStart.getUTCFullYear(), targetMonthStart.getUTCMonth(), targetDay));
}

export function resolveMonthStart(month: string | undefined, today: Date): Date {
  if (!month) {
    return startOfUtcMonth(today);
  }
  const [year, monthNumber] = month.split('-').map(Number);
  return new Date(Date.UTC(year, monthNumber - 1, 1));
}
