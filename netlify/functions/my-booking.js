import { TIMES } from "../lib/bookings.js";
import { withDb } from "../lib/db.js";
import { body, cleanCode, handle, HttpError, normEmail } from "../lib/http.js";

// POST /api/my-booking  { code, email, action: "find" | "cancel" }
export default handle(async (req) => {
  const d = await body(req);
  const key = [cleanCode(d.code), normEmail(d.email)];
  const cols = `b.code, b.chair_id AS chair, b.plan, b.price_cents AS price, b.status, b.name, lower(b.during) > now() AS "canCancel", ${TIMES}`;
  const match = `b.code = $1 AND b.email = $2 AND b.plan <> 'blocked'`;
  return withDb(async (db) => {
    if (d.action === "cancel")
      await db.query(
        `UPDATE bookings b SET status = 'cancelled', cancelled_at = now()
         WHERE ${match} AND b.status = 'confirmed' AND lower(b.during) > now()`, key);
    const { rows } = await db.query(`SELECT ${cols} FROM bookings b WHERE ${match}`, key);
    if (!rows[0]) throw new HttpError(404, "No booking matches that code and email. Check both and try again.");
    if (d.action === "cancel" && rows[0].status !== "cancelled")
      throw new HttpError(409, "This rental has already started, so it can't be cancelled here. Contact the shop.");
    return { booking: rows[0] };
  });
});

export const config = {
  path: "/api/my-booking",
  method: "POST",
  rateLimit: { windowLimit: 15, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
