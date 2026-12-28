import { CHAIR_COUNT, hasStarted, money, PLANS, shopNow } from "../shop-config.js";
import { $, api, clash, firstBookableDay, HOURS, hoursText, niceDate, onSubmit, say, stamp } from "./site.js";

$("#hours").textContent = hoursText();
$("#from").textContent = `From ${money(PLANS.hourly.price)} an hour or ${money(PLANS.monthly.price)} a month. See what's free and pick your time.`;

// One live line under the headline. If it can't load, it simply isn't shown.
const date = firstBookableDay(), now = shopNow();
api(`availability?from=${date}`).then(({ busy }) => {
  const open = Array.from({ length: CHAIR_COUNT }, (_, i) => i + 1).filter((chair) =>
    HOURS.some((x) => !hasStarted(date, x, now) && !clash(busy, chair, stamp(date, x), stamp(date, x + 1)))).length;
  const when = date === now.date ? "today" : `on ${niceDate(date, { weekday: "long", month: "long", day: "numeric" })}`;
  $("#live").classList.toggle("full", !open);
  $("#live").textContent = open ? `${open} of ${CHAIR_COUNT} chairs have open hours ${when}.` : `Every chair is taken ${when}. Look at the next day.`;
}).catch(() => {});

const form = $("#yearly-form");
onSubmit(form, async (data, msg) => {
  await api("inquiries", data);
  form.reset();
  say(msg, "Sent. The owner will get back to you.", "good");
});
