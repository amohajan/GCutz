import { CHAIR_COUNT, money, shopNow } from "../shop-config.js";
import { $, api, h, niceSpan, onSubmit, planLabel, say } from "./site.js";

let password = sessionStorage.getItem("owner") || "";
const msg = $("#owner-msg");
const send = (data) => api("owner", data, { authorization: "Bearer " + encodeURIComponent(password) });

const table = (heads, rows, empty) => rows.length
  ? h("table", {}, h("thead", {}, h("tr", {}, heads.map((x) => h("th", { scope: "col" }, x)))), h("tbody", {}, rows.map((r) => h("tr", {}, r.map((c) => h("td", {}, c))))))
  : h("p", {}, empty);
const person = (x) => [x.name, x.email && h("br"), x.email && h("a", { href: "mailto:" + x.email }, x.email), x.phone && h("br"), x.phone && h("a", { href: "tel:" + x.phone.replace(/[^\d+]/g, "") }, x.phone)];

// A button that asks first if needed, sends the action, then refreshes the page's data.
const act = (label, data, ask) => h("button", { class: "btn alt", onclick: async (e) => {
  if (ask && !confirm(ask)) return;
  e.target.disabled = true;
  try { await send(typeof data === "function" ? data() : data); await load("Saved."); } catch (err) { say(msg, err.message, "bad"); e.target.disabled = false; msg.scrollIntoView({ block: "center" }); }
} }, label);

async function load(note = "") {
  const o = await send({ action: "overview" });
  $("#bookings").replaceChildren(table(["Chair", "When", "Rental", "Who", "Note", ""], o.bookings.map((b) => [
    String(b.chair), niceSpan(b.start, b.end), b.plan === "blocked" ? "Out of service" : [planLabel(b.plan), h("br"), money(b.price)], person(b), [b.notes, h("br"), h("small", {}, b.code)],
    act(b.plan === "blocked" ? "Unblock" : "Cancel", { action: "cancelBooking", id: b.id }, b.plan === "blocked" ? null : `Cancel ${b.name}'s booking for chair ${b.chair}? They are not told automatically, so contact them.`),
  ]), "No current or upcoming bookings."));
  $("#orders").replaceChildren(table(["Code", "Items", "Total before tax", "Who", ""], o.orders.map((x) => [
    x.code, x.items.map((i) => h("div", {}, `${i.quantity} × ${i.name}`)), money(x.total), person(x),
    [act("Picked up", { action: "finishOrder", id: x.id, pickedUp: true }), act("Cancel", { action: "finishOrder", id: x.id, pickedUp: false }, "Cancel this order and put the items back in stock?")],
  ]), "No orders waiting."));
  $("#inquiries").replaceChildren(table(["Who", "Message", ""], o.inquiries.map((x) => [person(x), x.message, act("Mark done", { action: "finishInquiry", id: x.id })]), "No requests waiting."));
  $("#stock").replaceChildren(table(["Product", "Price ($)", "In stock", ""], o.products.map((p) => {
    const price = h("input", { type: "number", min: "0.01", step: "0.01", value: (p.price / 100).toFixed(2), "aria-label": `${p.name} price` });
    const stock = h("input", { type: "number", min: "0", step: "1", value: p.stock, "aria-label": `${p.name} stock` });
    return [p.name, price, stock, act("Save", () => ({ action: "updateProduct", id: p.id, price: Math.round(Number(price.value) * 100), stock: stock.value === "" ? -1 : Number(stock.value) }))];
  }), "No products."));
  $("#login").hidden = true;
  $("#panel").hidden = false;
  say(msg, note, "good");
}

onSubmit($("#login"), async (d) => {
  password = d.password;
  await load();
  sessionStorage.setItem("owner", password);
});
$("#refresh").onclick = () => load("Up to date.").catch((e) => say(msg, e.message, "bad"));
$("#signout").onclick = () => { sessionStorage.removeItem("owner"); location.reload(); };

const block = $("#block");
block.chair.append(...Array.from({ length: CHAIR_COUNT }, (_, i) => h("option", {}, String(i + 1))));
block.from.min = block.to.min = shopNow().date;
block.addEventListener("submit", async (e) => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(block));
  try { await send({ action: "blockChair", ...d, chair: Number(d.chair) }); block.reset(); await load(`Chair ${d.chair} is blocked.`); } catch (err) { say(msg, err.message, "bad"); }
  msg.scrollIntoView({ block: "center" });
});

if (password) load().catch(() => { sessionStorage.removeItem("owner"); });
