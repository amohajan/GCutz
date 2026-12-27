import { SHOP } from "../../public/shop-config.js";
import { HttpError, newCode } from "./http.js";

const LOCAL = (edge) => `to_char(${edge}(b.during) AT TIME ZONE '${SHOP.timeZone}', 'YYYY-MM-DD"T"HH24:MI')`;
export const TIMES = `${LOCAL("lower")} AS "start", ${LOCAL("upper")} AS "end"`;
export const RANGE = (a, b) =>
  `tstzrange(${a}::timestamp AT TIME ZONE '${SHOP.timeZone}', ${b}::timestamp AT TIME ZONE '${SHOP.timeZone}', '[)')`;

// Confirmed bookings overlapping a window. Never returns who booked.
export async function busyBetween(db, start, end) {
  const { rows } = await db.query(
    `SELECT b.chair_id AS chair, ${TIMES} FROM bookings b
     WHERE b.status = 'confirmed' AND b.during && ${RANGE("$1", "$2")} ORDER BY lower(b.during)`,
    [start, end],
  );
  return rows;
}

// There is deliberately no "is it free?" check first: two people could both pass it.
// The insert itself is the check, and the no_double_booking constraint decides.
export async function insertBooking(db, b) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const { rows } = await db.query(
        `INSERT INTO bookings AS b (code, chair_id, plan, during, price_cents, name, email, phone, notes)
         VALUES ($1, $2, $3, ${RANGE("$4", "$5")}, $6, $7, $8, $9, $10)
         RETURNING b.code, b.chair_id AS chair, b.plan, b.price_cents AS price, ${TIMES}`,
        [newCode(), b.chair, b.plan, b.start, b.end, b.price, b.name, b.email, b.phone, b.notes],
      );
      return rows[0];
    } catch (e) {
      if (e.code === "23P01")
        throw new HttpError(409, `Chair ${b.chair} is already taken for some of that time. Pick another chair or time.`, { clash: true });
      // 23505: booking code already used. 40P01: deadlock between simultaneous inserts.
      if (e.code !== "23505" && e.code !== "40P01") throw e;
    }
  }
  throw new HttpError(503, "A lot of people are booking right now. Try again.");
}
