// Runs against an in-memory Netlify database, or a real Postgres if TEST_DB_URL is set
// (it must be empty: the migrations are applied to it).
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { addDays, addMonths, isOpenDay, planBooking, shopNow } from "../public/shop-config.js";

const MIGRATIONS = new URL("../netlify/database/migrations/", import.meta.url);
const api = {};
let local;
process.env.ADMIN_PASSWORD = "test päss";

before(async () => {
  if (process.env.TEST_DB_URL) {
    process.env.NETLIFY_DB_URL = process.env.TEST_DB_URL;
    const { withDb } = await import("../netlify/lib/db.js");
    await withDb(async (db) => {
      for (const f of readdirSync(MIGRATIONS).sort()) await db.query(readFileSync(new URL(f, MIGRATIONS), "utf8"));
    });
  } else {
    const { NetlifyDB } = await import("@netlify/database-dev");
    local = new NetlifyDB({ logger: () => {} });
    process.env.NETLIFY_DB_URL = await local.start();
    await local.applyMigrations(MIGRATIONS.pathname);
  }
  for (const f of ["availability", "book", "my-booking", "products", "orders", "inquiries", "owner"])
    api[f] = (await import(`../netlify/functions/${f}.js`)).default;
});
after(() => local?.stop());

const call = async (fn, data, headers = {}) => {
  const res = await api[fn](new Request("http://x/", { method: "POST", body: JSON.stringify(data), headers }));
  return { status: res.status, ...(await res.json()) };
};
const busy = async (from, to = from) =>
  (await (await api.availability(new Request(`http://x/?from=${from}&to=${to}`))).json()).busy;
const owner = (data) => call("owner", data, { authorization: "Bearer " + encodeURIComponent("test päss") });

const ME = { name: "Test Barber", email: "Barber@Example.com", phone: "215 555 0100" };
const openDayFrom = (d) => { while (!isOpenDay(d)) d = addDays(d, 1); return d; };
const day = (n) => openDayFrom(addDays(shopNow().date, n));
const book = (x) => call("book", { ...ME, chair: 1, plan: "hourly", hours: 1, startHour: 9, ...x });

test("prices and lengths", async () => {
  const date = day(3);
  const cases = [
    [{ plan: "hourly", hours: 3, startHour: 9, chair: 1 }, 3600, "T12:00"],
    [{ plan: "half_day", startHour: 9, chair: 2 }, 4000, "T13:00"],
    [{ plan: "full_day", startHour: 11, chair: 3 }, 7000, "T19:00"],
  ];
  for (const [x, price, end] of cases) {
    const r = await book({ date, ...x });
    assert.equal(r.status, 200, r.error);
    assert.equal(r.booking.price, price);
    assert.equal(r.booking.end, date + end);
  }
  const w = await book({ date, plan: "weekly", chair: 4 });
  assert.equal(w.booking.end, addDays(date, 7) + "T00:00");
  const m = await book({ date, plan: "monthly", chair: 5 });
  assert.equal(m.booking.price, 80000);
  assert.equal(m.booking.end, addMonths(date, 1) + "T00:00");
  assert.equal(addMonths("2027-01-31", 1), "2027-02-28");
});

test("overlaps are refused, back-to-back and other chairs are fine", async () => {
  const date = day(20);
  assert.equal((await book({ date, plan: "half_day", startHour: 10 })).status, 200); // 10 to 2
  assert.equal((await book({ date, startHour: 13 })).status, 409);
  assert.equal((await book({ date, plan: "full_day", startHour: 9 })).status, 409);
  assert.equal((await book({ date, plan: "weekly" })).status, 409);
  assert.equal((await book({ date, plan: "monthly" })).status, 409);
  assert.equal((await book({ date, startHour: 14 })).status, 200);
  assert.equal((await book({ date, startHour: 9 })).status, 200);
  assert.equal((await book({ date, startHour: 13, chair: 2 })).status, 200);
});

test("a weekly rental blocks every hour inside it and nothing after", async () => {
  const date = day(40);
  assert.equal((await book({ date, plan: "weekly", chair: 6 })).status, 200);
  assert.equal((await book({ date: openDayFrom(addDays(date, 2)), chair: 6, startHour: 15 })).status, 409);
  assert.equal((await book({ date: openDayFrom(addDays(date, 7)), chair: 6 })).status, 200);
});

test("simultaneous requests for one slot: exactly one wins", async () => {
  const date = day(60);
  const r = await Promise.all(Array.from({ length: 12 }, (_, i) => book({ date, chair: 7, plan: "half_day", startHour: 9 + (i % 4) })));
  assert.equal(r.filter((x) => x.status === 200).length, 1);
  assert.equal(r.filter((x) => x.status === 409).length, 11);
  assert.equal((await busy(date)).filter((b) => b.chair === 7).length, 1);
});

test("bad requests are refused", async () => {
  const date = day(10);
  for (const x of [
    { date: addDays(shopNow().date, -1) }, { date: "2027-02-30" }, { date, startHour: 8 }, { date, startHour: 19 },
    { date, plan: "full_day", startHour: 12 }, { date, hours: 4 }, { date, hours: 1.5 }, { date, plan: "blocked" }, { date, plan: "constructor" },
    { date, chair: 10 }, { date, chair: 0 }, { date, chair: "1" }, { date, email: "nope" }, { date, phone: "123" }, { date: day(300) }, { date, website: "spam" },
  ]) assert.equal((await book(x)).status, 400, JSON.stringify(x));
  let sunday = date; while (isOpenDay(sunday)) sunday = addDays(sunday, 1);
  assert.equal((await book({ date: sunday })).status, 400);
  const now = { date, hour: 10, minute: 1 };
  assert.ok(planBooking({ plan: "hourly", hours: 1, date, startHour: 10 }, now).error);
  assert.ok(!planBooking({ plan: "hourly", hours: 1, date, startHour: 11 }, now).error);
  assert.ok(planBooking({ plan: "weekly", date }, now).error);
});

test("availability hides personal details", async () => {
  const rows = await busy(day(20));
  assert.ok(rows.length);
  for (const b of rows) assert.deepEqual(Object.keys(b).sort(), ["chair", "end", "start"]);
});

test("cancelling needs the right email and frees the slot", async () => {
  const date = day(70);
  const { booking } = await book({ date, chair: 8 });
  assert.equal((await call("my-booking", { code: booking.code, email: "other@example.com", action: "cancel" })).status, 404);
  assert.equal((await book({ date, chair: 8 })).status, 409);
  const r = await call("my-booking", { code: booking.code.toLowerCase(), email: ME.email, action: "cancel" });
  assert.equal(r.booking.status, "cancelled");
  assert.equal((await book({ date, chair: 8 })).status, 200);
});

test("orders take stock once and never oversell", async () => {
  const stock = async (id) => (await (await api.products(new Request("http://x/"))).json()).products.find((p) => p.id === id).stock;
  const n = await stock("razor");
  const one = () => call("orders", { ...ME, items: [{ id: "razor", quantity: 1 }] });
  // The in-memory database shares one session, so transactions can't overlap there.
  // With TEST_DB_URL the orders really are simultaneous.
  const r = [];
  if (local) for (let i = 0; i < n + 4; i++) r.push(await one());
  else r.push(...(await Promise.all(Array.from({ length: n + 4 }, one))));
  assert.equal(r.filter((x) => x.status === 200).length, n);
  assert.equal(await stock("razor"), 0);
  // One line failing leaves the other untouched.
  const combs = await stock("comb");
  assert.equal((await call("orders", { ...ME, items: [{ id: "comb", quantity: 2 }, { id: "razor", quantity: 1 }] })).status, 409);
  assert.equal(await stock("comb"), combs);
  // Cancelling twice restocks once.
  const o = (await owner({ action: "overview" })).orders[0];
  await owner({ action: "finishOrder", id: o.id, pickedUp: false });
  await owner({ action: "finishOrder", id: o.id, pickedUp: false });
  assert.equal(await stock("razor"), 1);
});

test("owner page: password, blocking a chair, inquiries, products", async () => {
  assert.equal((await call("owner", { action: "overview" })).status, 401);
  assert.equal((await call("owner", { action: "overview" }, { authorization: "Bearer wrong" })).status, 401);
  const from = day(90);
  assert.equal((await owner({ action: "blockChair", chair: 9, from, to: addDays(from, 2) })).status, 200);
  assert.equal((await book({ date: from, chair: 9 })).status, 409);
  await call("inquiries", { ...ME, message: "Yearly rental" });
  const o = await owner({ action: "overview" });
  assert.equal(o.inquiries.length, 1);
  const b = o.bookings.find((x) => x.plan === "blocked");
  await owner({ action: "cancelBooking", id: b.id });
  assert.equal((await book({ date: from, chair: 9 })).status, 200);
  assert.equal((await owner({ action: "updateProduct", id: "comb", price: 950, stock: 5 })).status, 200);
  assert.equal((await owner({ action: "updateProduct", id: "comb", price: 950, stock: -5 })).status, 400);
});
