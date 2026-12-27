import { CHAIR_COUNT, planBooking } from "../../public/shop-config.js";
import { insertBooking } from "../lib/bookings.js";
import { withDb } from "../lib/db.js";
import { body, contact, handle, HttpError, str } from "../lib/http.js";

// POST /api/bookings  { chair, plan, date, startHour, hours, name, email, phone, notes }
export default handle(async (req) => {
  const d = await body(req);
  if (!Number.isInteger(d.chair) || d.chair < 1 || d.chair > CHAIR_COUNT) throw new HttpError(400, "Choose a chair.");
  const slot = planBooking(d); // price and times always come from the server's copy of the rules
  if (slot.error) throw new HttpError(400, slot.error);
  const who = contact(d);
  const booking = await withDb((db) =>
    insertBooking(db, { ...slot, ...who, chair: d.chair, plan: d.plan, notes: str(d.notes, 500) }));
  return { booking };
});

export const config = {
  path: "/api/bookings",
  method: "POST",
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
