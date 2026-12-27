// Shared by every page.
import { addDays, CLOSE_HOUR, hourLabel, isOpenDay, OPEN_DAYS, OPEN_HOUR, PLANS, SHOP, shopNow } from "../shop-config.js";

for (const el of document.querySelectorAll("[data-shop]")) {
  const key = el.dataset.shop;
  el.textContent = SHOP[key];
  if (key === "phone") el.href = "tel:" + SHOP.phone.replace(/[^\d+]/g, "");
  if (key === "email") el.href = "mailto:" + SHOP.email;
}

export const $ = (s) => document.querySelector(s);

// Builds elements. Strings always become text, never HTML, so user input is safe to show.
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === false || v == null) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...kids.flat().filter((x) => x != null && x !== false));
  return el;
}

export async function api(path, data, headers = {}) {
  let res, out;
  try {
    res = await fetch("/api/" + path, data === undefined ? {} : {
      method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(data),
    });
  } catch {
    throw new Error("Can't reach the shop's booking system. Check your connection and try again.");
  }
  try { out = await res.json(); } catch { out = {}; }
  if (!res.ok) {
    const fallback = res.status === 429 ? "Too many tries in a row. Wait a minute and try again." : "Something went wrong. Try again in a minute.";
    throw Object.assign(new Error(out.error || fallback), { status: res.status });
  }
  return out;
}

export function say(el, text = "", kind = "") {
  el.className = "msg " + kind;
  el.textContent = text;
}

// Runs a form's request once at a time and shows any error under the button.
export function onSubmit(form, fn) {
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const button = form.querySelector(".btn"), msg = form.querySelector(".msg");
    if (button.disabled) return;
    button.disabled = true;
    say(msg);
    try {
      await fn(Object.fromEntries(new FormData(form)), msg);
    } catch (err) {
      say(msg, err.message, "bad");
    } finally {
      button.disabled = false;
    }
  });
}

export const niceDate = (d, opts = { weekday: "short", month: "short", day: "numeric" }) =>
  new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", ...opts });

const at = (t) => `${niceDate(t.slice(0, 10))}, ${hourLabel(Number(t.slice(11, 13)))}`;

// start/end are "YYYY-MM-DDTHH:MM"; an end at midnight means "through the day before".
export function niceSpan(start, end) {
  const [d1, d2] = [start.slice(0, 10), end.slice(0, 10)];
  if (d1 === d2) return `${at(start)} to ${hourLabel(Number(end.slice(11, 13)))}`;
  if (end.endsWith("T00:00") && start.endsWith("T00:00")) return `${niceDate(d1)} through ${niceDate(addDays(d2, -1))}`;
  return `${at(start)} to ${at(end)}`;
}

export const facts = (rows) => h("dl", { class: "facts" }, rows.map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, v))));
export const planLabel = (p) => PLANS[p]?.label ?? "Out of service";

export function firstBookableDay() {
  const now = shopNow();
  let d = now.hour >= CLOSE_HOUR - 1 ? addDays(now.date, 1) : now.date;
  while (!isOpenDay(d)) d = addDays(d, 1);
  return d;
}

const DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export function hoursText() {
  const inRow = OPEN_DAYS.every((d, i) => i === 0 || d === OPEN_DAYS[i - 1] + 1);
  const days = inRow && OPEN_DAYS.length > 1 ? `${DAY[OPEN_DAYS[0]]} to ${DAY[OPEN_DAYS.at(-1)]}` : OPEN_DAYS.map((d) => DAY[d]).join(", ");
  return `Open ${days}, ${hourLabel(OPEN_HOUR)} to ${hourLabel(CLOSE_HOUR)}`;
}

export const HOURS = Array.from({ length: CLOSE_HOUR - OPEN_HOUR }, (_, i) => OPEN_HOUR + i);
export const stamp = (date, hour) => `${date}T${String(hour).padStart(2, "0")}:00`;
export const clash = (busy, chair, start, end) => busy.find((b) => b.chair === chair && b.start < end && b.end > start);
