import { CHAIR_COUNT, hasStarted, money, PLANS, shopNow } from "../shop-config.js";
import { $, api, clash, firstBookableDay, h, HOURS, hoursText, niceDate, onSubmit, say, stamp } from "./site.js";
import { productCard } from "./product-card.js";

$("#hours").textContent = hoursText();
$("#rates").append(
  ...Object.values(PLANS).map((p) => h("div", {}, h("dt", {}, p.label, h("small", {}, p.note)), h("dd", {}, money(p.price), h("small", {}, p.unit)))),
  h("div", {}, h("dt", {}, "Yearly", h("small", {}, "Arranged with the owner")), h("dd", {}, h("small", {}, h("a", { href: "#yearly" }, "Contact the owner")))),
);

const SEAT = "M12 4h14c2 0 3 1 3 3v19H12zM8 28h26c2 0 3 1 3 3v3H8zM18 34h8v10h-8zM10 44h24v4H10zM34 20h7v3h-4v6h-3zM16 0h7v3h-7z";
async function today() {
  const date = firstBookableDay(), now = shopNow(), isToday = date === now.date;
  try {
    const { busy } = await api(`availability?from=${date}`);
    $("#today-title").textContent = isToday ? "Open chairs today" : `Open chairs on ${niceDate(date, { weekday: "long", month: "long", day: "numeric" })}`;
    $("#today").replaceChildren(...Array.from({ length: CHAIR_COUNT }, (_, i) => {
      const chair = i + 1;
      const state = HOURS.map((x) => clash(busy, chair, stamp(date, x), stamp(date, x + 1)) ? "taken" : hasStarted(date, x, now) ? "past" : "free");
      const free = state.filter((s) => s === "free").length;
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "4 0 40 48"); svg.setAttribute("aria-hidden", "true");
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", SEAT); svg.append(path);
      return h("a", { class: "seat" + (free ? "" : " full"), href: `/book?date=${date}` }, svg, `Chair ${chair}`,
        h("span", { class: "mini", "aria-hidden": "true" }, state.map((s) => h("i", { class: s }))),
        h("small", {}, free ? `${free} ${free === 1 ? "hour" : "hours"} free` : "Taken"));
    }));
  } catch (e) {
    $("#today").replaceChildren(h("p", {}, e.message));
  }
}
today();

api("products").then(({ products }) =>
  $("#teaser").append(...["pomade", "beardoil", "aftershave", "shave"].map((id) => products.find((p) => p.id === id)).filter(Boolean)
    .map((p) => productCard(p, h("a", { href: "/shop" }, "View in shop")))),
).catch(() => $("#teaser").append(h("p", {}, "Products can't be shown right now.")));

const form = $("#yearly-form");
onSubmit(form, async (data, msg) => {
  await api("inquiries", data);
  form.reset();
  say(msg, "Sent. The owner will get back to you.", "good");
});
