import { Temporal } from "temporal-polyfill";
import { CALENDAR_TIME_ZONE } from "@/lib/calendarTime";

// helpers for the statistics pages' month state (/admin/statistics and
// /chef/statistics), with no database access.
// the selected month lives in ?month=YYYY-MM

// how far back the month dropdown and the previous button go
const MONTHS_AVAILABLE = 24;
// the "Hours by month" chart shows this many months, ending at the selected one
export const CHART_MONTHS = 6;

export type Month = Temporal.PlainYearMonth;

// the kitchen's current month, so the page never goes past it
export function currentMonth(): Month {
  return Temporal.Now.plainDateISO(CALENDAR_TIME_ZONE).toPlainYearMonth();
}

// every month the page can show, newest first
export function availableMonths(): Month[] {
  const now = currentMonth();
  return Array.from({ length: MONTHS_AVAILABLE }, (_, i) =>
    now.subtract({ months: i }),
  );
}

// search params come straight from the URL, so anything unexpected, in the
// future, or older than the dropdown falls back to the current month
export function parseMonth(value: unknown): Month {
  const months = availableMonths();
  if (typeof value !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) {
    return months[0];
  }
  return months.find(month => month.toString() === value) ?? months[0];
}

// first day of the month, the format the usage RPCs take
export const firstDay = (month: Month) =>
  month.toPlainDate({ day: 1 }).toString();

// the RPC range covering `count` months that end at `month` (p_to exclusive)
export function monthRange(month: Month, count = 1) {
  return {
    from: firstDay(month.subtract({ months: count - 1 })),
    to: firstDay(month.add({ months: 1 })),
  };
}

// the `count` months ending at `month`, oldest first
export function monthsEndingAt(month: Month, count: number): Month[] {
  return Array.from({ length: count }, (_, i) =>
    month.subtract({ months: count - 1 - i }),
  );
}

// RPC rows carry "2026-11-01"; this matches them to a Month
export const monthKey = (date: string) => date.slice(0, 7);

const monthFormat = (options: Intl.DateTimeFormatOptions) => (month: Month) =>
  new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(
    new Date(Date.UTC(month.year, month.month - 1, 1)),
  );

// "November, 2026", as the design writes it
export const monthLabel = (month: Month) =>
  `${monthFormat({ month: "long" })(month)}, ${month.year}`;

// "Nov", under each chart bar
export const shortMonthLabel = monthFormat({ month: "short" });

// links that keep the selected month. the current month is the default, so
// it's left out
export function withMonth(path: string, month: Month) {
  return Temporal.PlainYearMonth.compare(month, currentMonth()) === 0
    ? path
    : `${path}?month=${month.toString()}`;
}

// hours to one decimal at most: 12, 12.5
export const formatHours = (hours: number) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(hours);

// everything the month control needs, as plain strings: each dropdown option
// and the previous/next links, keeping the rest of the path
export function monthControl(path: string, month: Month) {
  const months = availableMonths();
  const index = months.findIndex(m => m.equals(month));
  return {
    selected: month.toString(),
    options: months.map(m => ({
      value: m.toString(),
      label: monthLabel(m),
      href: withMonth(path, m),
    })),
    prevHref:
      index < months.length - 1 ? withMonth(path, months[index + 1]) : null,
    nextHref: index > 0 ? withMonth(path, months[index - 1]) : null,
  };
}

// the chart's months with their hours, zero for months with no row
export function chartMonths(
  month: Month,
  rows: { month: string; freeHours: number; paidHours: number }[],
) {
  return monthsEndingAt(month, CHART_MONTHS).map(m => {
    const key = m.toString();
    const matching = rows.filter(row => monthKey(row.month) === key);
    return {
      key,
      label: shortMonthLabel(m),
      fullLabel: monthLabel(m),
      freeHours: matching.reduce((sum, row) => sum + row.freeHours, 0),
      paidHours: matching.reduce((sum, row) => sum + row.paidHours, 0),
    };
  });
}
