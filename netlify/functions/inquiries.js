import { withDb } from "../lib/db.js";
import { body, contact, handle, str } from "../lib/http.js";

// POST /api/inquiries: yearly rental requests from the home page.
export default handle(async (req) => {
  const d = await body(req);
  const who = contact(d);
  await withDb((db) => db.query("INSERT INTO inquiries (name, email, phone, message) VALUES ($1, $2, $3, $4)",
    [who.name, who.email, who.phone, str(d.message, 2000)]));
  return { ok: true };
});

export const config = {
  path: "/api/inquiries",
  method: "POST",
  rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
