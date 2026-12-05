// Tests every API key in .env.local without printing any secret.
// Run from the project folder:  node scripts/check-keys.mjs
import { readFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const envFile = existsSync(".env.local") ? ".env.local" : existsSync(".env") ? ".env" : null;
if (!envFile) {
  console.log("No .env.local found. Copy .env.example to .env.local and fill it in.");
  process.exit(1);
}
const env = {};
for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}

const results = [];

async function check(name, required, fn) {
  if (required.some((k) => !env[k])) {
    results.push([name, "--", "not set (skipped)"]);
    return;
  }
  try {
    const [ok, detail] = await fn();
    results.push([name, ok ? "OK" : "FAIL", detail]);
  } catch (e) {
    results.push([name, "FAIL", e.cause?.code || e.message]);
  }
}

async function http(url, opts = {}) {
  const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(15000) });
  let body = "";
  try { body = await r.text(); } catch {}
  return { status: r.status, body };
}

await check("Supabase (anon key)", ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"], async () => {
  const k = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const r = await http(`${env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, "")}/auth/v1/settings`, { headers: { apikey: k } });
  return [r.status === 200, `HTTP ${r.status}`];
});

await check("Anthropic (Claude)", ["ANTHROPIC_API_KEY"], async () => {
  const r = await http("https://api.anthropic.com/v1/models?limit=1", {
    headers: { "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
  });
  return [r.status === 200, `HTTP ${r.status}`];
});

await check("Google Gemini", ["GEMINI_API_KEY"], async () => {
  const r = await http("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", {
    headers: { "x-goog-api-key": env.GEMINI_API_KEY },
  });
  return [r.status === 200, `HTTP ${r.status}`];
});

// Each key in GEMINI_API_KEYS (rotation), tested one by one; only the key number is shown.
const geminiPool = [...new Set((env.GEMINI_API_KEYS ?? "").split(",").map((k) => k.trim()).filter(Boolean))];
for (const [i, key] of geminiPool.entries()) {
  env[`__GEMINI_POOL_${i}`] = key;
  await check(`Gemini key #${i + 1} of ${geminiPool.length}`, [`__GEMINI_POOL_${i}`], async () => {
    const r = await http("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", {
      headers: { "x-goog-api-key": key },
    });
    return [r.status === 200, `HTTP ${r.status}`];
  });
}

await check("Groq", ["GROQ_API_KEY"], async () => {
  const r = await http("https://api.groq.com/openai/v1/models", {
    headers: { Authorization: `Bearer ${env.GROQ_API_KEY}` },
  });
  return [r.status === 200, `HTTP ${r.status}`];
});

// Local tools that log in through the browser rather than .env
function tool(name, cmd, okText) {
  try {
    const out = execSync(cmd, { stdio: ["ignore", "pipe", "pipe"], timeout: 20000 }).toString().trim();
    results.push([name, "OK", okText(out)]);
  } catch {
    results.push([name, "FAIL", "not logged in / not installed"]);
  }
}
tool("GitHub CLI", "gh api user --jq .login", (o) => `logged in as ${o}`);
tool("Vercel CLI", "vercel whoami", (o) => `logged in as ${o.split(/\r?\n/).pop()}`);

const w = Math.max(...results.map((r) => r[0].length));
console.log(`\nChecked ${envFile}\n`);
for (const [n, s, d] of results) console.log(`${n.padEnd(w)}  ${s.padEnd(4)}  ${d}`);
const failed = results.filter((r) => r[1] === "FAIL").length;
console.log(failed ? `\n${failed} problem(s) to fix.` : "\nAll configured services work.");
