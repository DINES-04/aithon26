// Tests every API key in .env.local without printing any secret.
// Run from the project folder:  node scripts/check-keys.mjs
import { readFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";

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

const basic = (u, p) => "Basic " + Buffer.from(`${u}:${p}`).toString("base64");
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

await check("Supabase (service role)", ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"], async () => {
  const k = env.SUPABASE_SERVICE_ROLE_KEY;
  // New-style secret keys (sb_secret_...) go only in the apikey header; legacy JWT keys also need Bearer.
  const headers = k.startsWith("sb_secret_") ? { apikey: k } : { apikey: k, Authorization: `Bearer ${k}` };
  const r = await http(`${env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, "")}/auth/v1/admin/users?per_page=1`, { headers });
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

await check("OpenAI", ["OPENAI_API_KEY"], async () => {
  const r = await http("https://api.openai.com/v1/models", { headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}` } });
  return [r.status === 200, `HTTP ${r.status}`];
});

await check("Sarvam AI", ["SARVAM_API_KEY"], async () => {
  const r = await http("https://api.sarvam.ai/translate", {
    method: "POST",
    headers: { "api-subscription-key": env.SARVAM_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ input: "Hello", source_language_code: "en-IN", target_language_code: "ta-IN" }),
  });
  if (r.status === 401 || r.status === 403) return [false, `HTTP ${r.status} (key rejected)`];
  return [r.status === 200, r.status === 200 ? "HTTP 200 (translated to Tamil)" : `HTTP ${r.status} (key accepted, check request)`];
});

await check("Telegram bot", ["TELEGRAM_BOT_TOKEN"], async () => {
  const r = await http(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/getMe`);
  const j = JSON.parse(r.body || "{}");
  return [j.ok === true, j.ok ? `bot @${j.result.username}` : `HTTP ${r.status}`];
});

await check("Twilio", ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN"], async () => {
  const r = await http(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}.json`, {
    headers: { Authorization: basic(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN) },
  });
  return [r.status === 200, `HTTP ${r.status}`];
});

await check("Razorpay (test mode)", ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"], async () => {
  const r = await http("https://api.razorpay.com/v1/orders?count=1", {
    headers: { Authorization: basic(env.RAZORPAY_KEY_ID, env.RAZORPAY_KEY_SECRET) },
  });
  const mode = env.RAZORPAY_KEY_ID.startsWith("rzp_test_") ? "test key" : "WARNING: not a test key";
  return [r.status === 200, `HTTP ${r.status}, ${mode}`];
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
const ngrokCfg = [join(homedir(), "AppData", "Local", "ngrok", "ngrok.yml"), join(homedir(), ".config", "ngrok", "ngrok.yml")]
  .find((p) => existsSync(p) && /authtoken:\s*\S+/.test(readFileSync(p, "utf8")));
results.push(["ngrok", ngrokCfg ? "OK" : "FAIL", ngrokCfg ? "authtoken saved" : "run: ngrok config add-authtoken <token>"]);

const w = Math.max(...results.map((r) => r[0].length));
console.log(`\nChecked ${envFile}\n`);
for (const [n, s, d] of results) console.log(`${n.padEnd(w)}  ${s.padEnd(4)}  ${d}`);
const failed = results.filter((r) => r[1] === "FAIL").length;
console.log(failed ? `\n${failed} problem(s) to fix.` : "\nAll configured services work.");
