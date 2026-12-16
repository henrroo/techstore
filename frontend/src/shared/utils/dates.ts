/** Adds business days (Monday to Friday) to a date. */
export function addBusinessDays(from: Date, days: number): Date {
  const date = new Date(from);
  let added = 0;
  while (added < days) {
    date.setDate(date.getDate() + 1);
    const weekday = date.getDay();
    if (weekday !== 0 && weekday !== 6) added += 1;
  }
  return date;
}

const shortDate = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

/** "Thu, Dec 18 – Mon, Dec 22" for a delivery window of min..max business days. */
export function deliveryWindow(from: Date, minDays = 2, maxDays = 4): string {
  return `${shortDate.format(addBusinessDays(from, minDays))} – ${shortDate.format(addBusinessDays(from, maxDays))}`;
}
