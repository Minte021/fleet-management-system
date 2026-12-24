// Local-time date helpers ('YYYY-MM-DD'), so "today" matches the depot's clock, not UTC.
const pad = (n) => String(n).padStart(2, '0');

export function toLocalDate(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const today = () => toLocalDate(new Date());

export function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return toLocalDate(new Date(y, m - 1, d + days));
}

export function startOfMonth(dateStr = today()) {
  return `${dateStr.slice(0, 7)}-01`;
}
