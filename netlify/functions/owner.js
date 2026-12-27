import { addDays, CHAIR_COUNT, parseDate } from "../../public/shop-config.js";
import { insertBooking, TIMES } from "../lib/bookings.js";
import { transaction, withDb } from "../lib/db.js";
import { body, handle, HttpError, str } from "../lib/http.js";
import { requireOwner } from "../lib/owner-auth.js";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const id = (d) => {
  if (!UUID.test(d.id ?? "")) throw new HttpError(400, "That record could not be found.");
  return d.id;
};

const actions = {
  async overview(db) {
    const q = async (sql) => (await db.query(sql)).rows;
    return {
      bookings: await q(`SELECT b.id, b.code, b.chair_id AS chair, b.plan, b.price_cents AS price, b.name, b.email, b.phone, b.notes, ${TIMES}
        FROM bookings b WHERE b.status = 'confirmed' AND upper(b.during) > now() ORDER BY lower(b.during), b.chair_id LIMIT 500`),
      orders: await q(`SELECT o.id, o.code, o.name, o.email, o.phone, o.total_cents AS total, o.status,
          json_agg(json_build_object('name', p.name, 'quantity', i.quantity) ORDER BY p.sort) AS items
        FROM orders o JOIN order_items i ON i.order_id = o.id JOIN products p ON p.id = i.product_id
        WHERE o.status = 'reserved' GROUP BY o.id ORDER BY o.created_at LIMIT 500`),
      inquiries: await q("SELECT id, name, email, phone, message, created_at FROM inquiries WHERE NOT handled ORDER BY created_at LIMIT 200"),
      products: await q("SELECT id, name, price_cents AS price, stock FROM products ORDER BY sort, id"),
    };
  },
  async cancelBooking(db, d) {
    await db.query("UPDATE bookings SET status = 'cancelled', cancelled_at = now() WHERE id = $1 AND status = 'confirmed'", [id(d)]);
    return { ok: true };
  },
  async blockChair(db, d) {
    if (!Number.isInteger(d.chair) || d.chair < 1 || d.chair > CHAIR_COUNT) throw new HttpError(400, "Choose a chair.");
    if (!parseDate(d.from) || !parseDate(d.to) || d.to < d.from) throw new HttpError(400, "The last day must be on or after the first day.");
    if (d.to > addDays(d.from, 400)) throw new HttpError(400, "Block at most 400 days at a time.");
    return { booking: await insertBooking(db, {
      chair: d.chair, plan: "blocked", start: `${d.from}T00:00`, end: `${addDays(d.to, 1)}T00:00`,
      price: 0, name: "Owner", email: "", phone: "", notes: str(d.notes, 500),
    }) };
  },
  async finishOrder(db, d) {
    const status = d.pickedUp === true ? "picked_up" : "cancelled";
    return transaction(db, async () => {
      const { rowCount } = await db.query("UPDATE orders SET status = $2 WHERE id = $1 AND status = 'reserved'", [id(d), status]);
      // Cancelled orders go back on the shelf, once.
      if (rowCount && status === "cancelled") {
        const { rows } = await db.query("SELECT product_id, quantity FROM order_items WHERE order_id = $1 ORDER BY product_id", [d.id]);
        for (const r of rows) await db.query("UPDATE products SET stock = stock + $2 WHERE id = $1", [r.product_id, r.quantity]);
      }
      return { ok: true };
    });
  },
  async finishInquiry(db, d) {
    await db.query("UPDATE inquiries SET handled = true WHERE id = $1", [id(d)]);
    return { ok: true };
  },
  async updateProduct(db, d) {
    if (!Number.isInteger(d.price) || d.price < 1 || d.price > 1_000_000) throw new HttpError(400, "Enter a price above $0.");
    if (!Number.isInteger(d.stock) || d.stock < 0 || d.stock > 100_000) throw new HttpError(400, "Stock must be 0 or more.");
    await db.query("UPDATE products SET price_cents = $2, stock = $3 WHERE id = $1", [str(d.id, 60), d.price, d.stock]);
    return { ok: true };
  },
};

// POST /api/owner  { action, ... } with the owner password in the Authorization header
export default handle(async (req) => {
  requireOwner(req);
  const d = await body(req);
  if (!Object.hasOwn(actions, d.action ?? "")) throw new HttpError(400, "Unknown action.");
  return withDb((db) => actions[d.action](db, d));
});

export const config = {
  path: "/api/owner",
  method: "POST",
  rateLimit: { windowLimit: 40, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
