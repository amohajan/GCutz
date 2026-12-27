"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function Login() {
  const router = useRouter();
  const [mode, setMode] = useState("login");
  const [f, setF] = useState({ email: "", password: "", name: "", phone: "" });
  const [msg, setMsg] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setMsg(null);
    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email: f.email, password: f.password,
        options: { data: { full_name: f.name, phone: f.phone } },
      });
      if (error) return setMsg({ err: true, t: error.message });
      if (!data.session) return setMsg({ t: "Account created. Check your email to confirm it, then log in." });
      router.push("/book");
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: f.email, password: f.password });
      if (error) return setMsg({ err: true, t: error.message });
      router.push("/book");
    }
  }
  return (
    <main className="wrap">
      <h1>{mode === "login" ? "Log in" : "Create account"}</h1>
      <form onSubmit={submit}>
        {mode === "signup" && (<>
          <label htmlFor="n">Full name</label><input id="n" required value={f.name} onChange={set("name")} />
          <label htmlFor="p">Phone</label><input id="p" required value={f.phone} onChange={set("phone")} />
        </>)}
        <label htmlFor="e">Email</label><input id="e" type="email" required value={f.email} onChange={set("email")} />
        <label htmlFor="pw">Password</label><input id="pw" type="password" minLength={8} required value={f.password} onChange={set("password")} />
        <p><button className="btn" type="submit">{mode === "login" ? "Log in" : "Create account"}</button></p>
      </form>
      {msg && <div className={`msg ${msg.err ? "err" : "ok"}`}>{msg.t}</div>}
      <button className="btn alt" onClick={() => setMode(mode === "login" ? "signup" : "login")}>
        {mode === "login" ? "New barber? Create an account" : "Have an account? Log in"}
      </button>
    </main>
  );
}
