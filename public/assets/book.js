import {
  addDays, addMonths, CHAIR_COUNT, hasStarted, hourLabel, isOpenDay, MAX_DAYS_AHEAD, MAX_HOURLY,
  money, OPEN_HOUR, parseDate, planBooking, PLANS, SHOP, shopNow,
} from "../shop-config.js";
import { $, api, clash, facts, firstBookableDay, h, HOURS, niceDate, niceSpan, onSubmit, planLabel, say, stamp } from "./site.js";

const params = new URLSearchParams(location.search);
const state = {
  plan: Object.hasOwn(PLANS, params.get("plan") ?? "") ? params.get("plan") : "hourly",
  hours: 1,
  date: parseDate(params.get("date")) ? params.get("date") : firstBookableDay(),
  busy: null,
  pick: null, // { chair, startHour }
};
const isPeriod = () => !!(PLANS[state.plan].days || PLANS[state.plan].months);
const len = () => (state.plan === "hourly" ? state.hours : PLANS[state.plan].hours);
const request = (startHour) => ({ plan: state.plan, date: state.date, hours: state.hours, startHour });
const lastDay = () => {
  const p = PLANS[state.plan];
  return p.days ? addDays(state.date, p.days - 1) : p.months ? addDays(addMonths(state.date, p.months), -1) : state.date;
};
const msg = $("#board-msg");

/* ---- controls ---- */
$("#plans").append(...Object.entries(PLANS).map(([id, p]) => h("label", {},
  h("input", { type: "radio", name: "plan", value: id, checked: id === state.plan, onchange: () => change({ plan: id }) }),
  p.label, h("b", {}, money(p.price)), h("small", {}, p.note))));
$("#hours").append(...Array.from({ length: MAX_HOURLY }, (_, i) => h("option", { value: i + 1 }, i ? `${i + 1} hours` : "1 hour")));
$("#hours").onchange = (e) => change({ hours: Number(e.target.value) });
const dateInput = $("#date");
dateInput.min = shopNow().date;
dateInput.max = addDays(shopNow().date, MAX_DAYS_AHEAD);
dateInput.onchange = () => parseDate(dateInput.value) && change({ date: dateInput.value });
const step = (dir) => {
  let d = addDays(state.date, dir);
  while (!isOpenDay(d)) d = addDays(d, dir);
  if (d >= dateInput.min && d <= dateInput.max) change({ date: d });
};
$("#prev").onclick = () => step(-1);
$("#next").onclick = () => step(1);

function change(next) {
  Object.assign(state, next, { pick: null, busy: null });
  say(msg);
  say($("#form .msg"));
  load();
}

/* ---- availability ---- */
let ticket = 0;
async function load(quiet = false) {
  const mine = ++ticket;
  if (!quiet) render();
  try {
    const { busy } = await api(`availability?from=${state.date}&to=${lastDay()}`);
    if (mine !== ticket) return; // a newer choice is already loading
    state.busy = busy;
    if (state.pick) {
      const s = planBooking(request(state.pick.startHour));
      if (s.error || clash(busy, state.pick.chair, s.start, s.end)) {
        const chair = state.pick.chair;
        state.pick = null;
        say(msg, `Chair ${chair} was just taken for that time. Pick another.`, "bad");
      }
    }
    render();
  } catch (e) {
    if (mine !== ticket || quiet) return;
    $("#board").replaceChildren(h("p", { class: "msg bad" }, e.message + " "), h("button", { type: "button", class: "btn alt", onclick: () => load() }, "Try again"));
  }
}
// Keep the board current while someone is deciding.
setInterval(() => { if (!document.hidden && !$("#booking").hidden) load(true); }, 20_000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && !$("#booking").hidden) load(true); });

const slotFree = (chair, startHour) => {
  const s = planBooking(request(startHour));
  return !s.error && !clash(state.busy, chair, s.start, s.end);
};
// Clicking any free hour finds a block that includes it: starting there if possible,
// otherwise starting a little earlier (5 PM for a half day becomes 3 to 7 PM).
const blockFor = (chair, hour) => {
  for (let s = hour; s > hour - len(); s--) if (slotFree(chair, s)) return s;
  return null;
};

/* ---- drawing ---- */
function render() {
  dateInput.value = state.date;
  $("#hours-wrap").hidden = state.plan !== "hourly";
  $("#date-label").textContent = isPeriod() ? "First day" : "Date";
  $("#board-title").textContent = isPeriod()
    ? `${niceDate(state.date)} through ${niceDate(lastDay())}`
    : niceDate(state.date, { weekday: "long", month: "long", day: "numeric" });
  document.querySelector(".k.short").hidden = isPeriod();
  const legendShort = document.querySelector(".k.short").nextSibling;
  legendShort.textContent = isPeriod() ? "" : "Gap too short or past ";

  const focus = document.activeElement?.dataset?.key;
  const board = $("#board");
  const problem = planBooking(request(isPeriod() ? undefined : OPEN_HOUR), { ...shopNow(), hour: 0, minute: 0 }).error
    || (isPeriod() && planBooking(request()).error);
  if (problem) board.replaceChildren(h("p", { class: "msg bad" }, problem));
  else if (!state.busy) board.replaceChildren(h("p", {}, "Checking the chairs…"));
  else if (isPeriod()) board.replaceChildren(...chairs().map(periodRow));
  else drawHours(board);
  if (focus) board.querySelector(`[data-key="${focus}"]`)?.focus();
  drawSummary();
}
const chairs = () => Array.from({ length: CHAIR_COUNT }, (_, i) => i + 1);
const chairName = (c) => h("b", {}, h("i", { class: `sw p${c}`, "aria-hidden": "true" }), h("span", {}, h("span", { class: "word" }, "Chair "), String(c)));

function drawHours(board) {
  const cols = `--n:${HOURS.length}`;
  const now = shopNow();
  let tabStop = false;
  board.replaceChildren(
    h("div", { class: "line hd", style: cols, "aria-hidden": "true" }, h("span"), HOURS.map((x) => {
      const [n, half] = hourLabel(x).split(" ");
      return h("span", {}, n, h("small", {}, " " + half));
    })),
    ...chairs().map((chair) => h("div", { class: "line", style: cols, role: "group", "aria-label": `Chair ${chair}` }, chairName(chair), HOURS.map((x) => {
      const taken = clash(state.busy, chair, stamp(state.date, x), stamp(state.date, x + 1));
      const past = hasStarted(state.date, x, now);
      const start = taken || past ? null : blockFor(chair, x);
      const p = state.pick;
      const sel = p?.chair === chair && x >= p.startHour && x < p.startHour + len();
      const kind = sel ? "sel" : taken ? "taken" : past ? "past" : start === null ? "short" : "free";
      const word = { sel: "your pick", taken: "taken", past: "past", short: `free, but not for ${len()} hours in a row`, free: "free" }[kind];
      const focusable = !tabStop && kind !== "taken" && kind !== "past";
      if (focusable) tabStop = true;
      return h("button", {
        type: "button", class: `cell ${kind}`, "data-key": `${chair}-${x}`, "data-chair": chair, "data-hour": x, "data-start": start ?? undefined,
        tabindex: focusable ? 0 : -1, "aria-pressed": sel ? "true" : "false", "aria-disabled": start === null ? "true" : undefined,
        "aria-label": `Chair ${chair}, ${hourLabel(x)}: ${word}`, title: `${hourLabel(x)}: ${word}`,
        onclick: () => {
          if (start === null) return say(msg, taken ? `Chair ${chair} is taken at ${hourLabel(x)}.` : past ? "That hour has passed." : `Chair ${chair} doesn't have ${len()} hours in a row free around ${hourLabel(x)}.`, "bad");
          choose({ chair, startHour: start });
        },
      });
    }))),
  );
}
// Show the whole block that a click would pick.
$("#board").addEventListener("pointerover", (e) => {
  for (const c of document.querySelectorAll(".cell.hint")) c.classList.remove("hint");
  const { chair, start } = e.target.dataset ?? {};
  if (start !== undefined) for (let x = Number(start); x < Number(start) + len(); x++) document.querySelector(`[data-key="${chair}-${x}"]`)?.classList.add("hint");
});
$("#board").addEventListener("keydown", (e) => {
  const move = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
  const { chair, hour } = e.target.dataset;
  if (!move || !hour) return;
  e.preventDefault();
  const to = document.querySelector(`[data-key="${Number(chair) + move[0]}-${Number(hour) + move[1]}"]`);
  if (to) { e.target.tabIndex = -1; to.tabIndex = 0; to.focus(); }
});

function periodRow(chair) {
  const s = planBooking(request());
  const hits = state.busy.filter((b) => b.chair === chair && b.start < s.end && b.end > s.start);
  const days = [];
  for (let d = state.date; d <= lastDay(); d = addDays(d, 1)) days.push(d);
  const sel = state.pick?.chair === chair;
  return h("div", { class: "period" + (sel ? " sel" : "") }, chairName(chair),
    h("div", { class: "days", "aria-hidden": "true" }, days.map((d) => h("i", { class: clash(hits, chair, stamp(d, 0), stamp(addDays(d, 1), 0)) ? "taken" : "" }))),
    hits.length ? h("span", {}, "Not free") : h("button", { type: "button", class: "btn" + (sel ? "" : " alt"), "data-key": `p${chair}`, "aria-pressed": sel ? "true" : "false", "aria-label": `Pick chair ${chair}`, onclick: () => choose({ chair }) }, sel ? "Picked" : "Pick"),
    hits.length ? h("p", {}, `Taken ${niceSpan(hits[0].start, hits[0].end)}${hits.length > 1 ? `, and ${hits.length - 1} more` : ""}`) : null);
}

function choose(pick) {
  state.pick = pick;
  const s = planBooking(request(pick.startHour));
  say(msg, `Chair ${pick.chair}, ${niceSpan(s.start, s.end)}. Add your details to book it.`, "good");
  say($("#form .msg"));
  render();
}

function drawSummary() {
  const p = state.pick;
  $("#form").hidden = !p;
  if (!p) return $("#summary").replaceChildren(h("p", {}, isPeriod() ? "Pick a chair that's free for the whole time." : "Pick a free hour on the board to start."));
  const s = planBooking(request(p.startHour));
  $("#summary").replaceChildren(h("i", { class: `sw p${p.chair}`, "aria-hidden": "true" }), facts([["Chair", String(p.chair)], ["Rental", planLabel(state.plan)], ["When", niceSpan(s.start, s.end)], ["Price", money(s.price)]]),
    h("p", {}, "Pay at the shop. Bring your own tools."));
}

/* ---- booking ---- */
onSubmit($("#form"), async (data) => {
  try {
    const { booking: b } = await api("bookings", { ...data, ...request(state.pick.startHour), chair: state.pick.chair });
    $("#booking").hidden = true;
    const done = $("#done");
    done.replaceChildren(h("h1", {}, `Chair ${b.chair} is yours`),
      h("p", { class: "lead" }, "Save this code. You need it to look up or cancel your booking."),
      h("p", { class: "code" }, b.code),
      facts([["Chair", String(b.chair)], ["Rental", planLabel(b.plan)], ["When", niceSpan(b.start, b.end)], ["Pay at the shop", money(b.price)], ["Where", `${SHOP.street}, ${SHOP.city}`]]),
      h("p", {}, "Plans changed? Cancel on ", h("a", { href: "/my-booking" }, "My booking"), " any time before your rental starts."));
    done.hidden = false;
    done.focus();
    scrollTo(0, 0);
  } catch (e) {
    if (e.status === 409) {
      // Someone else got there first: redraw the board and explain.
      state.pick = null;
      say(msg, e.message, "bad");
      await load(true);
      msg.scrollIntoView({ block: "center" });
      return;
    }
    throw e;
  }
});

load();
