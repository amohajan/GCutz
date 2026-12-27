import { withDb } from "../lib/db.js";
import { handle } from "../lib/http.js";

export default handle(() => withDb(async (db) => {
  const { rows } = await db.query(
    "SELECT id, name, description, category, size, price_cents AS price, stock FROM products ORDER BY sort, id");
  return { products: rows };
}));

export const config = { path: "/api/products", method: "GET" };
