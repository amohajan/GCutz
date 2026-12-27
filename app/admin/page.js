"use client";
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { CHAIR_COUNT } from "@/lib/shopConfig";
import { shopTime, fmtDateTime, todayStr } from "@/lib/time";

export default function Admin() {
  const [ok, setOk] = useState(null);
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState(null);
  const [blk, setBlk] = useState({ chair: 1, date: todayStr(), from: 10, to: 18 });

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("admin_list_bookings");
    if (error) return setOk(false);
    setOk(true); setRows(data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function cancel(id) {
    if (!confirm("Cancel this booking?")) return;
    const { error } = await supabase.rpc("cancel_booking", { p_id: id });
    setMsg(error ? { err: true, t: error.message } : { t: "Cancelled." }); load();
  }
  async function block(e) {
    e.preventDefault();
    const { error } = await supabase.rpc("admin_block", {
      p_chair: Number(blk.chair),
      p_start: shopTime(blk.date, Number(blk.from)).toISOString(),
      p_end: shopTime(blk.date, Number(blk.to)).toISOString(),
    });
    setMsg(error ? { err: true, t: error.message } : { t: "Chair blocked." }); load();
  }

  if (ok === null) return <main className="wrap"><p>Loading...</p></main>;
  if (!ok) return <main className="wrap"><h1>Admin</h1><div className="msg err">This page is for the shop owner only.</div></main>;
  return (
    <main className="wrap">
      <h1>Admin</h1>
      {msg && <div className={`msg ${msg.err ? "err" : "ok"}`}>{msg.t}</div>}
      <form className="card" onSubmit={block}>
        <h3>Block a chair (maintenance)</h3>
        <label htmlFor="c">Chair</label>
        <select id="c" value={blk.chair} onChange={(e) => setBlk({ ...blk, chair: e.target.value })}>
          {Array.from({ length: CHAIR_COUNT }, (_, i) => <option key={i} value={i + 1}>Chair {i + 1}</option>)}
        </select>
        <label htmlFor="bd">Date</label><input id="bd" type="date" value={blk.date} onChange={(e) => setBlk({ ...blk, date: e.target.value })} />
        <label htmlFor="bf">From hour (24h)</label><input id="bf" type="number" min="10" max="17" value={blk.from} onChange={(e) => setBlk({ ...blk, from: e.target.value })} />
        <label htmlFor="bt">Until hour (24h)</label><input id="bt" type="number" min="11" max="18" value={blk.to} onChange={(e) => setBlk({ ...blk, to: e.target.value })} />
        <p><button className="btn" type="submit">Block chair</button></p>
      </form>
      <h2>All bookings</h2>
      <div className="gridwrap"><table className="list">
        <thead><tr><th>Chair</th><th>Barber</th><th>Phone</th><th>Type</th><th>From</th><th>Until</th><th>Price</th><th>Status</th><th></th></tr></thead>
        <tbody>{rows.map((b) => (
          <tr key={b.id}>
            <td>{b.chair_id}</td><td>{b.barber}</td><td>{b.phone}</td><td>{b.rental_type.replace("_", " ")}</td>
            <td>{fmtDateTime(b.starts)}</td><td>{fmtDateTime(b.ends)}</td><td>${b.price_cents / 100}</td><td>{b.status}</td>
            <td>{b.status !== "cancelled" && <button className="btn alt" onClick={() => cancel(b.id)}>Cancel</button>}</td>
          </tr>))}</tbody>
      </table></div>
    </main>
  );
}
