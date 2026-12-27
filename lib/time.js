import { SHOP } from "./shopConfig";
const TZ = SHOP.timezone;

// Convert a shop-local date ("2026-12-14") and hour (10) into a real Date (handles daylight saving).
export function shopTime(dateStr, hour) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const target = Date.UTC(y, m - 1, d, hour);
  let utc = target;
  for (let i = 0; i < 2; i++) {
    const p = {};
    new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric" })
      .formatToParts(new Date(utc)).forEach(x => (p[x.type] = Number(x.value)));
    utc += target - Date.UTC(p.year, p.month - 1, p.day, p.hour);
  }
  return new Date(utc);
}
export const isClosedDay = (dateStr) => {
  const [y, m, d] = dateStr.split("-").map(Number);
  return SHOP.closedDays.includes(new Date(y, m - 1, d).getDay());
};
export const fmtHour = (h) => `${((h + 11) % 12) + 1}:00 ${h < 12 ? "AM" : "PM"}`;
export const fmtDateTime = (iso) =>
  new Date(iso).toLocaleString("en-US", { timeZone: TZ, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
export const todayStr = () => new Date().toLocaleDateString("en-CA", { timeZone: TZ });
