// Small date helpers for the task calendar. A "key" is a calendar day written
// as "YYYY-MM-DD" in the user's OWN time zone - the same form the server stores.
const pad = (n) => String(n).padStart(2, "0");

export const toKey = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const monthKeyOf = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;

export const fromKey = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const firstOfMonth = (date) => new Date(date.getFullYear(), date.getMonth(), 1);

// The weeks to show for a month, Monday first. Each week is 7 Date objects;
// the trailing week is dropped if it contains no day of this month.
export function monthWeeks(monthDate) {
  const first = firstOfMonth(monthDate);
  const offset = (first.getDay() + 6) % 7; // Monday = 0
  const start = new Date(first.getFullYear(), first.getMonth(), 1 - offset);

  const days = Array.from(
    { length: 42 },
    (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
  );

  const weeks = [];
  for (let i = 0; i < 42; i += 7) weeks.push(days.slice(i, i + 7));

  const last = weeks[weeks.length - 1];
  if (!last.some((d) => d.getMonth() === first.getMonth())) weeks.pop();

  return weeks;
}
