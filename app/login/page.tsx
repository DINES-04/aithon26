"use client";

// Email + password login with Supabase Auth.
// For a fast demo, turn off "Confirm email" in Supabase: Authentication → Sign In / Providers → Email.
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

const input =
  "w-full rounded-lg border border-black/15 bg-transparent px-3 py-2 text-sm dark:border-white/20";
const button =
  "rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50";

export default function LoginPage() {
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => setUser(data.user));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);

  if (!supabase) {
    return <p className="text-sm opacity-70">Add the Supabase keys to .env.local to enable login.</p>;
  }
  const sb = supabase;

  async function submit(mode: "in" | "up") {
    setBusy(true);
    setMessage("");
    const { error } =
      mode === "in"
        ? await sb.auth.signInWithPassword({ email, password })
        : await sb.auth.signUp({ email, password });
    setBusy(false);
    if (error) setMessage(error.message);
    else if (mode === "up") setMessage("Account created. If email confirmation is on, check your inbox.");
  }

  if (user) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm">
          Signed in as <strong>{user.email}</strong>
        </p>
        <button className={button} onClick={() => sb.auth.signOut()}>
          Sign out
        </button>
      </div>
    );
  }

  return (
    <form
      className="mx-auto flex max-w-sm flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        submit("in");
      }}
    >
      <h1 className="text-lg font-semibold">Login</h1>
      <input className={input} type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <input
        className={input}
        type="password"
        placeholder="Password (min 6 characters)"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
        minLength={6}
      />
      <div className="flex gap-2">
        <button className={button} disabled={busy}>
          Sign in
        </button>
        <button type="button" className={`${button} opacity-80`} disabled={busy} onClick={() => submit("up")}>
          Sign up
        </button>
      </div>
      {message && <p className="text-sm">{message}</p>}
    </form>
  );
}
