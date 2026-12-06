// Small formatting helpers shared by the screens.

export function clock(date: Date) {
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function duration(minutes: number) {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

export function naira(amount: number) {
  const n = Math.round(amount);
  return `₦${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function dayDiff(d: Date) {
  return Math.round((startOfDay(new Date()).getTime() - startOfDay(d).getTime()) / 86400000);
}

export const dayName = (d: Date) => DAYS[d.getDay()];
export const shortDate = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;

// For lists: "2:14 AM", "Yesterday", "Mon", "7 Nov".
export function whenShort(iso: string) {
  const d = new Date(iso);
  const diff = dayDiff(d);
  if (diff <= 0) return clock(d);
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return dayName(d);
  return shortDate(d);
}

// For details: "Today, 6:10 PM", "Yesterday, 6:05 PM", "Sat 7 Nov, 10:05 AM".
export function whenLong(iso: string) {
  const d = new Date(iso);
  const diff = dayDiff(d);
  const time = clock(d);
  if (diff <= 0) return `Today, ${time}`;
  if (diff === 1) return `Yesterday, ${time}`;
  return `${dayName(d)} ${shortDate(d)}, ${time}`;
}
