/**
 * Plain-text date/time entry helpers for the teacher scheduling forms
 * (new/recurring class, reschedule). No date/time picker package is
 * installed (`@react-native-community/datetimepicker` is not in
 * `package.json`), so these forms take a `YYYY-MM-DD` date field and an
 * `HH:mm` (24-hour) time field, validated with the regexes below, and
 * combine them into a real `Date` for the ISO string the backend expects.
 */

export const DATE_INPUT_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_INPUT_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Rejects strings that match the regex but aren't a real calendar date (e.g. 2026-02-30). */
export function isValidCalendarDate(value: string): boolean {
  if (!DATE_INPUT_REGEX.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

/** Combines a validated `YYYY-MM-DD` + `HH:mm` pair (local device time) into an ISO 8601 string for the API. */
export function combineDateTimeToIso(dateStr: string, timeStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);
  return new Date(year, month - 1, day, hour, minute, 0, 0).toISOString();
}
