import { transaction, withDb } from "../lib/db.js";
import { body, contact, handle, HttpError, newCode } from "../lib/http.js";

// POST /api/orders  { items: [{ id, quantity }], name, email, phone }
export default handle(async (req) => {
  const d = await body(req);
  const wanted = new Map();
  for (const i of Array.isArray(d.items) ? d.items.slice(0, 50) : []) {
    if (typeof i?.id !== "string" || !Number.isInteger(i.quantity) || i.quantity < 1 || i.quantity > 20)
      throw new HttpError(400, "Choose between 1 and 20 of each product.");
    wanted.set(i.id, (wanted.get(i.id) || 0) + i.quantity);
  }
  if (!wanted.size) throw new HttpError(400, "Your bag is empty.");
  const who = contact(d);

  return withDb((db) => transaction(db, async () => {
    let total = 0;
    const lines = [];
    // Same order every time, so two orders can't lock each other out.
    for (const [id, quantity] of [...wanted].sort(([a], [b]) => (a < b ? -1 : 1))) {
      // Takes stock only if enough is left. Two people can't both get the last one.
      const { rows } = await db.query(
        "UPDATE products SET stock = stock - $2 WHERE id = $1 AND stock >= $2 RETURNING name, price_cents AS price",
        [id, quantity]);
      if (!rows[0]) {
        const p = (await db.query("SELECT name, stock FROM products WHERE id = $1", [id])).rows[0];
        if (!p) throw new HttpError(400, "One of those products is no longer sold.");
        throw new HttpError(409, p.stock ? `Only ${p.stock} of ${p.name} left. Lower the quantity.` : `${p.name} just sold out. Remove it to continue.`);
      }
      total += rows[0].price * quantity;
      lines.push({ id, name: rows[0].name, quantity, price: rows[0].price });
    }
    const { rows: [order] } = await db.query(
      "INSERT INTO orders (code, name, email, phone, total_cents) VALUES ($1, $2, $3, $4, $5) RETURNING id, code",
      [newCode(), who.name, who.email, who.phone, total]);
    for (const l of lines)
      await db.query("INSERT INTO order_items (order_id, product_id, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
        [order.id, l.id, l.quantity, l.price]);
    return { order: { code: order.code, total, items: lines } };
  }));
});

export const config = {
  path: "/api/orders",
  method: "POST",
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
