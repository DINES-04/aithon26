"use client";

// Temporary setup-check page: shows connected services and an AI test box.
// The caregiver medical-history screens replace this page.
import { useEffect, useState } from "react";

type Health = Record<string, boolean | string | null>;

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
      <h2 className="mb-3 font-semibold">AI test</h2>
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
