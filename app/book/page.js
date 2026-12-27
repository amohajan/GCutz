"use client";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { SHOP, PLANS, CHAIR_COUNT } from "@/lib/shopConfig";
import { shopTime, isClosedDay, fmtHour, fmtDateTime, todayStr } from "@/lib/time";

function periodFor(type, hours, dateStr, hour) {
  const start = shopTime(dateStr, hour);
  let end;
  if (type === "hourly") end = new Date(start.getTime() + hours * 3600e3);
  else if (type === "half_day") end = new Date(start.getTime() + 4 * 3600e3);
  else if (type === "full_day") end = new Date(start.getTime() + 8 * 3600e3);
  else if (type === "weekly") end = new Date(start.getTime() + 7 * 864e5);
  else { end = new Date(start); end.setUTCMonth(end.getUTCMonth() + 1); }
  return [start, end];
}
function startHours(type, hours) {
  if (type === "weekly" || type === "monthly") return [SHOP.openHour];
  const len = type === "hourly" ? hours : PLANS[type].hours;
  const out = [];
  for (let h = SHOP.openHour; h + len <= SHOP.closeHour; h++) out.push(h);
  return out;
}

export default function Book() {
  const [user, setUser] = useState(undefined);
  const [type, setType] = useState("hourly");
  const [hours, setHours] = useState(1);
  const [date, setDate] = useState(todayStr());
  const [busy, setBusy] = useState([]);
  const [pick, setPick] = useState(null);
  const [msg, setMsg] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => { supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null)); }, []);

  const rows = startHours(type, hours);
  const closed = isClosedDay(date);

  const load = useCallback(async () => {
    if (closed) return setBusy([]);
    const [from] = periodFor("hourly", 1, date, 0);
    const [, to] = periodFor(type, hours, date, SHOP.openHour);
    const { data, error } = await supabase.rpc("get_busy", { p_from: from.toISOString(), p_to: to.toISOString() });
    if (error) setMsg({ err: true, t: error.message });
    else setBusy((data || []).map((b) => ({ chair: b.chair_id, s: new Date(b.starts), e: new Date(b.ends) })));
  }, [date, type, hours, closed]);

  useEffect(() => { setPick(null); load(); }, [load]);
  useEffect(() => { const t = setInterval(load, 30000); return () => clearInterval(t); }, [load]);

  const isFree = (chair, hour) => {
    const [s, e] = periodFor(type, hours, date, hour);
    if (s < new Date()) return false;
    return !busy.some((b) => b.chair === chair && b.s < e && b.e > s);
  };

  async function confirm() {
    setSaving(true); setMsg(null);
    const [s] = periodFor(type, hours, date, pick.hour);
    const { error } = await supabase.rpc("create_booking", {
      p_chair: pick.chair, p_type: type, p_start: s.toISOString(), p_hours: type === "hourly" ? hours : 1,
    });
    setSaving(false);
    if (error) setMsg({ err: true, t: error.message });
    else setMsg({ t: `Booked: Chair ${pick.chair}, ${fmtDateTime(s.toISOString())}. See it under My bookings.` });
    setPick(null);
    load();
  }

  const price = type === "hourly" ? PLANS.hourly.price * hours : PLANS[type].price;
  const [ps, pe] = pick ? periodFor(type, hours, date, pick.hour) : [];

  return (
    <main className="wrap">
      <h1>Book a chair</h1>
      <div className="card">
        <label htmlFor="t">Rental type</label>
        <select id="t" value={type} onChange={(e) => setType(e.target.value)}>
          {Object.entries(PLANS).map(([k, v]) => <option key={k} value={k}>{v.label} · ${v.price}{k === "hourly" ? "/hr" : ""}</option>)}
        </select>
        {type === "hourly" && (<>
          <label htmlFor="h">How many hours</label>
          <select id="h" value={hours} onChange={(e) => setHours(Number(e.target.value))}>
            {[1, 2, 3].map((n) => <option key={n} value={n}>{n} hour{n > 1 ? "s" : ""}</option>)}
          </select>
        </>)}
        <label htmlFor="d">{type === "weekly" || type === "monthly" ? "Start date" : "Date"}</label>
        <input id="d" type="date" min={todayStr()} value={date} onChange={(e) => setDate(e.target.value)} />
        <p style={{ margin: ".5rem 0 0" }}>Yearly rental? <Link href="/contact">Contact the owner</Link>.</p>
      </div>

      {user === null && <div className="msg">You can see availability below. <Link href="/login">Log in or create an account</Link> to book.</div>}
      {msg && <div className={`msg ${msg.err ? "err" : "ok"}`} role="status">{msg.t}</div>}

      {closed ? (
        <div className="msg err">The shop is closed on Sundays. Pick Monday to Saturday.</div>
      ) : (
        <>
          <p>Green is free. Grey is taken or already past. Pick a slot to see the price.{type === "full_day" && " A full day covers the whole 10 AM to 6 PM shift."}</p>
          <div className="gridwrap">
            <table className="grid">
              <thead>
                <tr><th scope="col">Start</th>{Array.from({ length: CHAIR_COUNT }, (_, i) => <th scope="col" key={i}>Chair {i + 1}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map((h) => (
                  <tr key={h}>
                    <th scope="row">{fmtHour(h)}</th>
                    {Array.from({ length: CHAIR_COUNT }, (_, i) => {
                      const chair = i + 1, free = isFree(chair, h);
                      const sel = pick?.chair === chair && pick?.hour === h;
                      return (
                        <td key={chair}>
                          <button className={`cell ${sel ? "sel" : ""}`} disabled={!free}
                            aria-label={`Chair ${chair} at ${fmtHour(h)}: ${free ? "available" : "unavailable"}`}
                            onClick={() => setPick({ chair, hour: h })}>{free ? (sel ? "Selected" : "Free") : "Taken"}</button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {pick && (
        <div className="card">
          <h3>Confirm your booking</h3>
          <p>Chair {pick.chair}<br />From {fmtDateTime(ps.toISOString())}<br />Until {fmtDateTime(pe.toISOString())}<br /><b>Price: ${price}</b>, paid at the shop.</p>
          {user ? <button className="btn" onClick={confirm} disabled={saving}>{saving ? "Booking..." : "Confirm booking"}</button>
                : <Link className="btn" href="/login">Log in to book</Link>}
        </div>
      )}
    </main>
  );
}
