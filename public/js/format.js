export function formatEventDate(value, timeZone) {
  if (!value) {
    return 'Date unknown';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'Date unknown';
  }
  const options = { dateStyle: 'medium', timeStyle: 'short' };
  if (timeZone) {
    options.timeZone = timeZone;
  }
  return new Intl.DateTimeFormat('en-GB', options).format(date);
}
