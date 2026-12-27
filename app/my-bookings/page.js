"use client";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { fmtDateTime } from "@/lib/time";

export default function MyBookings() {
  const [rows, setRows] = useState(null);
  const [msg, setMsg] = useState(null);
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("my_bookings");
    if (error) setMsg({ err: true, t: "Please log in to see your bookings." });
    setRows(data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function cancel(id) {
    if (!confirm("Cancel this booking?")) return;
    const { error } = await supabase.rpc("cancel_booking", { p_id: id });
    setMsg(error ? { err: true, t: error.message } : { t: "Booking cancelled." });
    load();
  }
  return (
    <main className="wrap">
      <h1>My bookings</h1>
      {msg && <div className={`msg ${msg.err ? "err" : "ok"}`}>{msg.t}</div>}
      {rows && rows.length === 0 && !msg?.err && <p>No bookings yet. <Link href="/book">Book a chair</Link>.</p>}
      {rows && rows.length > 0 && (
        <div className="gridwrap"><table className="list">
          <thead><tr><th>Chair</th><th>Type</th><th>From</th><th>Until</th><th>Price</th><th>Status</th><th></th></tr></thead>
          <tbody>{rows.map((b) => (
            <tr key={b.id}>
              <td>{b.chair_id}</td><td>{b.rental_type.replace("_", " ")}</td>
              <td>{fmtDateTime(b.starts)}</td><td>{fmtDateTime(b.ends)}</td>
              <td>${b.price_cents / 100}</td><td>{b.status}</td>
              <td>{b.status !== "cancelled" && new Date(b.starts) > new Date() && <button className="btn alt" onClick={() => cancel(b.id)}>Cancel</button>}</td>
            </tr>))}
          </tbody>
        </table></div>
      )}
    </main>
  );
}
