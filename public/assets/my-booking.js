import { money } from "../shop-config.js";
import { $, api, facts, h, niceSpan, onSubmit, planLabel, say } from "./site.js";

const form = $("#form");
const show = (b, key) => {
  const msg = h("p", { class: "msg", role: "alert" });
  const status = b.status === "cancelled" ? "Cancelled" : "Confirmed";
  $("#result").replaceChildren(h("h2", { style: "margin-top:2.5rem" }, `Chair ${b.chair}`),
    facts([["Status", status], ["Name", b.name], ["Rental", planLabel(b.plan)], ["When", niceSpan(b.start, b.end)], ["Price", money(b.price)]]),
    b.status === "confirmed" && b.canCancel ? h("button", {
      class: "btn alt", onclick: async (e) => {
        if (!confirm(`Cancel chair ${b.chair}, ${niceSpan(b.start, b.end)}? The chair opens up to other barbers right away.`)) return;
        e.target.disabled = true;
        try { show((await api("my-booking", { ...key, action: "cancel" })).booking, key); } catch (err) { say(msg, err.message, "bad"); e.target.disabled = false; }
      },
    }, "Cancel booking") : "", msg);
};
onSubmit(form, async ({ code, email }) => {
  $("#result").replaceChildren();
  show((await api("my-booking", { code, email, action: "find" })).booking, { code, email });
});
