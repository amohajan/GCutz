"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { SHOP } from "@/lib/shopConfig";

export default function Nav() {
  const [user, setUser] = useState(null);
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!user) return setAdmin(false);
    supabase.rpc("is_admin").then(({ data }) => setAdmin(!!data));
  }, [user]);
  return (
    <>
      <div className="pole" />
      <nav>
        <Link className="brand" href="/">{SHOP.name}</Link>
        <Link href="/book">Book a chair</Link>
        {user && <Link href="/my-bookings">My bookings</Link>}
        <Link href="/contact">Contact</Link>
        {admin && <Link href="/admin">Admin</Link>}
        {user ? <button onClick={() => supabase.auth.signOut()}>Log out</button> : <Link href="/login">Log in</Link>}
      </nav>
    </>
  );
}
