"use client";

// Starter home page: service status, an AI playground and a Supabase demo.
// Replace this page with the real product on the day; keep the patterns.
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Health = Record<string, boolean | string | null>;
type Note = { id: number; text: string; created_at: string };

const card = "rounded-xl border border-black/10 p-4 dark:border-white/15";
const button =
  "rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50";
const input =
  "w-full rounded-lg border border-black/15 bg-transparent px-3 py-2 text-sm dark:border-white/20";

export default function Home() {
  return (
    <div className="flex flex-col gap-6">
      <Status />
      <AiPlayground />
      <NotesDemo />
    </div>
  );
}

function Status() {
  const [health, setHealth] = useState<Health | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealth({}));
  }, []);

  return (
    <section className={card}>
      <h2 className="mb-3 font-semibold">Services</h2>
      {!health ? (
        <p className="text-sm opacity-70">Checking…</p>
      ) : (
        <ul className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
          {Object.entries(health).map(([name, value]) => (
            <li key={name} className="flex items-center gap-2">
              <span>{value ? "✅" : "⬜"}</span>
              <span>
                {name}
                {typeof value === "string" ? ` (${value})` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AiPlayground() {
  const [prompt, setPrompt] = useState("");
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setAnswer("");
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = await res.json();
      setAnswer(res.ok ? `${data.text}\n\n— ${data.provider} (${data.model})` : `Error: ${data.error}`);
    } catch {
      setAnswer("Error: could not reach /api/ai");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className={card}>
      <h2 className="mb-3 font-semibold">AI playground</h2>
      <form onSubmit={ask} className="flex flex-col gap-3">
        <textarea
          className={`${input} min-h-24`}
          placeholder="Ask something…"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />
        <button className={`${button} self-start`} disabled={loading || !prompt.trim()}>
          {loading ? "Thinking…" : "Ask"}
        </button>
      </form>
      {answer && <p className="mt-4 whitespace-pre-wrap text-sm">{answer}</p>}
    </section>
  );
}

function NotesDemo() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  function load() {
    if (!supabase) return;
    supabase
      .from("notes")
      .select("id, text, created_at")
      .order("created_at", { ascending: false })
      .limit(20)
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else setNotes(data ?? []);
      });
  }

  useEffect(load, []);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !text.trim()) return;
    const { error } = await supabase.from("notes").insert({ text: text.trim() });
    if (error) return setError(error.message);
    setText("");
    setError("");
    load();
  }

  return (
    <section className={card}>
      <h2 className="mb-3 font-semibold">Supabase demo (notes table)</h2>
      {!supabase ? (
        <p className="text-sm opacity-70">Add the Supabase URL and anon key to .env.local to enable this.</p>
      ) : (
        <>
          <form onSubmit={add} className="flex gap-2">
            <input className={input} placeholder="Write a note" value={text} onChange={(e) => setText(e.target.value)} />
            <button className={button} disabled={!text.trim()}>
              Add
            </button>
          </form>
          {error && (
            <p className="mt-3 text-sm text-red-600">
              {error} (did you run supabase/schema.sql?)
            </p>
          )}
          <ul className="mt-3 flex flex-col gap-1 text-sm">
            {notes.map((n) => (
              <li key={n.id}>• {n.text}</li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
