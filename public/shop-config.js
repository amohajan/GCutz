// The one place to change shop details, opening hours and chair prices.
// Both the website and the booking backend read this file.

export const SHOP = {
  name: "G-Cutz Saloon",
  street: "220 N Broad Street",
  city: "Lansdale, PA",
  phone: "(000) 000-0000", // PLACEHOLDER: replace with the shop phone
  email: "owner@example.com", // PLACEHOLDER: replace with the shop email
  timeZone: "America/New_York",
};

// ASSUMPTION: opening hours. 24-hour clock. Days: 0 = Sunday ... 6 = Saturday.
export const OPEN_HOUR = 9;
export const CLOSE_HOUR = 19;
export const OPEN_DAYS = [1, 2, 3, 4, 5, 6];

export const CHAIR_COUNT = 9; // adding chairs also needs a database migration, see README
export const MAX_DAYS_AHEAD = 180;
export const MAX_HOURLY = 3; // at 4 hours the half-day price is cheaper

// Prices in cents.
export const PLANS = {
  hourly: { label: "Hourly", price: 1200, unit: "per hour", note: "1 to 3 hours" },
  half_day: { label: "Half day", price: 4000, unit: "for 4 hours", hours: 4, note: "4 hours in a row" },
  full_day: { label: "Full day", price: 7000, unit: "for 8 hours", hours: 8, note: "8 hours in a row" },
  weekly: { label: "Weekly", price: 25000, unit: "per week", days: 7, note: "7 days in a row" }, // PLACEHOLDER price
  monthly: { label: "Monthly", price: 80000, unit: "per month", months: 1, note: "Same date next month" },
};

export const money = (cents) =>
  "$" + (cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2));

export const hourLabel = (h) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 || h === 24 ? "AM" : "PM"}`;

/* ---- date helpers. Dates are plain "YYYY-MM-DD" shop-local calendar days ---- */

export function parseDate(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(s + "T00:00:00Z");
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? null : d;
}
export const addDays = (s, n) => {
  const d = parseDate(s);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
// Jan 31 + 1 month = last day of February, not March 3.
export const addMonths = (s, n) => {
  const [y, m, day] = s.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(day, last))).toISOString().slice(0, 10);
};
export const weekday = (s) => parseDate(s).getUTCDay();
export const isOpenDay = (s) => OPEN_DAYS.includes(weekday(s));

// Current shop-local time as { date: "YYYY-MM-DD", hour: 14, minute: 5 }.
export function shopNow(now = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: SHOP.timeZone, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    }).formatToParts(now).map((x) => [x.type, x.value]),
  );
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), minute: Number(p.minute) };
}
export const hasStarted = (date, hour, now = shopNow()) =>
  date < now.date || (date === now.date && (hour < now.hour || (hour === now.hour && now.minute > 0)));

const pad = (n) => String(n).padStart(2, "0");

// Turns a request into { start, end, price } or { error }. start/end are shop-local
// "YYYY-MM-DDTHH:00" strings; end is exclusive. Used by the page and the server.
export function planBooking({ plan, date, startHour, hours }, now = shopNow()) {
  const p = Object.hasOwn(PLANS, plan ?? "") ? PLANS[plan] : null;
  if (!p) return { error: "Choose a rental length." };
  if (!parseDate(date)) return { error: "Choose a valid date." };
  if (!isOpenDay(date)) return { error: "The shop is closed that day. Choose another date." };
  if (date > addDays(now.date, MAX_DAYS_AHEAD)) return { error: `Bookings open ${MAX_DAYS_AHEAD} days ahead. Choose an earlier date.` };

  if (p.days || p.months) {
    if (hasStarted(date, OPEN_HOUR, now)) return { error: "Weekly and monthly rentals start at opening time. Choose a later date." };
    const end = p.days ? addDays(date, p.days) : addMonths(date, p.months);
    return { start: `${date}T00:00`, end: `${end}T00:00`, price: p.price };
  }
  const len = plan === "hourly" ? Number(hours) : p.hours;
  if (!Number.isInteger(len) || len < 1 || (plan === "hourly" && len > MAX_HOURLY)) return { error: `Hourly rentals run 1 to ${MAX_HOURLY} hours.` };
  if (!Number.isInteger(startHour) || startHour < OPEN_HOUR || startHour + len > CLOSE_HOUR)
    return { error: `That runs outside opening hours (${hourLabel(OPEN_HOUR)} to ${hourLabel(CLOSE_HOUR)}).` };
  if (hasStarted(date, startHour, now)) return { error: "That start time has passed. Choose a later one." };
  return { start: `${date}T${pad(startHour)}:00`, end: `${date}T${pad(startHour + len)}:00`, price: plan === "hourly" ? p.price * len : p.price };
}
