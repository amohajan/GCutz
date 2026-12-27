import { addDays, parseDate } from "../../public/shop-config.js";
import { busyBetween } from "../lib/bookings.js";
import { withDb } from "../lib/db.js";
import { handle, HttpError } from "../lib/http.js";

// GET /api/availability?from=2027-01-04&to=2027-01-10  (both days included)
export default handle(async (req) => {
  const q = new URL(req.url).searchParams;
  const from = q.get("from"), to = q.get("to") || from;
  if (!parseDate(from) || !parseDate(to) || to < from || to > addDays(from, 40))
    throw new HttpError(400, "Choose a valid date range.");
  return { busy: await withDb((db) => busyBetween(db, `${from}T00:00`, `${addDays(to, 1)}T00:00`)) };
});

export const config = { path: "/api/availability", method: "GET" };
