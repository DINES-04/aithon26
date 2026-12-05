// Medicines shown first in the Emergency summary (rule 5). Ordering only, never advice.
// Records never say "blood thinner", so this list is kept in code.
// UI label for this section: "Blood thinners and insulin on record" (never "high-attention" or "risk").

const HIGH_ATTENTION = [
  "clopidogrel",
  "aspirin",
  "ticagrelor",
  "prasugrel",
  "warfarin",
  "acenocoumarol",
  "apixaban",
  "rivaroxaban",
  "dabigatran",
  "heparin",
  "enoxaparin",
];

/** True for listed medicines and any insulin. Expects the generic name. */
export function isHighAttention(genericName: string): boolean {
  const n = genericName.trim().toLowerCase();
  return n.includes("insulin") || HIGH_ATTENTION.some((m) => n.includes(m));
}
