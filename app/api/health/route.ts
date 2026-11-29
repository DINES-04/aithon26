import { connection } from "next/server";
import { aiProvider } from "@/lib/ai";

// GET /api/health: which services are configured (true/false only, never the keys).
export async function GET() {
  await connection(); // read env at request time, not at build time
  const has = (...keys: string[]) => keys.every((k) => Boolean(process.env[k]));
  return Response.json({
    supabase: has("NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"),
    ai: aiProvider(),
    sarvam: has("SARVAM_API_KEY"),
    telegram: has("TELEGRAM_BOT_TOKEN"),
    twilio: has("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN"),
    razorpay: has("RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"),
  });
}
