import { money } from "../shop-config.js";
import { $, api, facts, h, onSubmit } from "./site.js";
import { productCard } from "./product-card.js";

let products = [];
let bag = {};
try { bag = JSON.parse(localStorage.getItem("bag")) || {}; } catch { /* private browsing: the bag lasts for this visit */ }

function set(id, n) {
  if (n > 0) bag[id] = n; else delete bag[id];
  try { localStorage.setItem("bag", JSON.stringify(bag)); } catch { /* same as above */ }
  render();
}

function render() {
  const focus = document.activeElement?.dataset?.key;
  // Never let the bag hold more than the shelf does.
  for (const id of Object.keys(bag)) {
    const p = products.find((x) => x.id === id), n = Math.min(Number(bag[id]) || 0, p?.stock ?? 0, 20);
    if (n > 0) bag[id] = n; else delete bag[id];
  }
  $("#products").replaceChildren(...products.map((p) => {
    const n = bag[p.id] || 0;
    return productCard(p, p.stock === 0 ? h("span", {}, "Sold out")
      : n >= Math.min(p.stock, 20) ? h("span", {}, `All ${n} in bag`)
      : h("button", { type: "button", class: "btn", "data-key": `add-${p.id}`, "aria-label": `Add ${p.name} to bag`, onclick: () => set(p.id, n + 1) }, n ? `Add (${n})` : "Add"));
  }));
  const lines = products.filter((p) => bag[p.id]);
  const total = lines.reduce((s, p) => s + p.price * bag[p.id], 0);
  $("#lines").replaceChildren(...(lines.length ? [
    ...lines.map((p) => h("div", { class: "bagline" }, h("span", {}, p.name), h("b", {}, money(p.price * bag[p.id])),
      h("div", { class: "qty" },
        h("button", { type: "button", "data-key": `less-${p.id}`, "aria-label": `One fewer ${p.name}`, onclick: () => set(p.id, bag[p.id] - 1) }, "−"),
        h("span", {}, String(bag[p.id])),
        h("button", { type: "button", "data-key": `more-${p.id}`, "aria-label": `One more ${p.name}`, onclick: () => set(p.id, Math.min(bag[p.id] + 1, p.stock, 20)) }, "+")))),
    h("div", { class: "total" }, h("span", {}, "Total"), h("span", {}, money(total))),
    h("p", {}, "Plus sales tax, paid at pickup."),
  ] : [h("p", {}, "Add a product to start your bag.")]));
  $("#form").hidden = !lines.length;
  const count = Object.values(bag).reduce((a, b) => a + b, 0);
  $("#bagbar").hidden = !count;
  $("#bagbar").textContent = `View bag: ${count} ${count === 1 ? "item" : "items"}, ${money(total)}`;
  if (focus) document.querySelector(`[data-key="${focus}"]`)?.focus();
}

async function load() {
  try {
    ({ products } = await api("products"));
    render();
  } catch (e) {
    $("#products").replaceChildren(h("p", {}, e.message));
  }
}

onSubmit($("#form"), async (data) => {
  try {
    const { order } = await api("orders", { ...data, items: Object.entries(bag).map(([id, quantity]) => ({ id, quantity })) });
    for (const id of Object.keys(bag)) set(id, 0);
    $("#store").hidden = true;
    const done = $("#done");
    done.replaceChildren(h("h1", {}, "Reserved for you"),
      h("p", { class: "lead" }, "Show this code at the shop to pick up and pay."), h("p", { class: "code" }, order.code),
      facts([...order.items.map((i) => [`${i.quantity} × ${i.name}`, money(i.price * i.quantity)]), ["Total before tax", money(order.total)]]),
      h("p", {}, h("a", { href: "/shop" }, "Back to products")));
    done.hidden = false;
    done.focus();
    scrollTo(0, 0);
  } catch (e) {
    if (e.status === 409) await load(); // stock changed while they were shopping
    throw e;
  }
});

load();
