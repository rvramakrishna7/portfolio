import { USD_TO_INR_RATE, GADGET_WORDS, JOB_WORDS } from "../../config/hackathons";

export interface HackathonClassifyInput {
  title: string;
  description?: string;
  prizeText?: string;
  feeText?: string;
  isFree?: boolean; // explicitly known from platform (e.g. devpost/devfolio are free)
  feeInr?: number;
  mode?: "online" | "in_person" | "hybrid" | "unknown";
  location?: string;
  eligibilityText?: string;
}

export interface HackathonClassifyResult {
  qualifies: boolean;
  rejectReason: string | null;
  hasCash: boolean;
  hasGadget: boolean;
  hasJob: boolean;
  certificateOnly: boolean;
  feeFree: boolean;
  indiaOk: boolean;
  prizeCashInr?: number;
  why: string[];
}

/**
 * Parses cash amounts in text (Rs, INR, Lakh, Crore, $, USD, EUR).
 * Returns highest found cash prize in INR.
 */
export function parseCashPrizeInr(text: string): number {
  if (!text) return 0;
  const clean = text.replace(/<[^>]+>/g, " ");

  // Strip out amounts that are explicitly labeled as credits (e.g. "$10,000 in cloud credits", "10k credits")
  const sanitized = clean.replace(
    /(?:(?:rs\.?|inr|₹|\$|usd|eur|euro)\s*[\d,]+(?:\.\d+)?|\d+\s*(?:lakh|lac|crore|k)?)\s*(?:in\s+)?(?:cloud\s+credits?|credits?|aws\s+credits?|azure\s+credits?|gcp\s+credits?)/gi,
    " "
  );

  let maxInr = 0;

  // 1. Lakhs (e.g. "5 Lakh", "5 Lakhs", "INR 10 Lakh")
  const lakhMatches = sanitized.matchAll(/(?:rs\.?|inr|₹)?\s*(\d+(?:\.\d+)?)\s*(?:lakh|lac)s?/gi);
  for (const m of lakhMatches) {
    const val = parseFloat(m[1]) * 100000;
    if (val > maxInr) maxInr = Math.round(val);
  }

  // 2. Crores
  const croreMatches = sanitized.matchAll(/(?:rs\.?|inr|₹)?\s*(\d+(?:\.\d+)?)\s*crores?/gi);
  for (const m of croreMatches) {
    const val = parseFloat(m[1]) * 10000000;
    if (val > maxInr) maxInr = Math.round(val);
  }

  // 3. USD ($ or USD)
  const usdMatches = sanitized.matchAll(/(?:\$|usd)\s*([\d,]+(?:\.\d+)?)/gi);
  for (const m of usdMatches) {
    const rawNum = m[1].replace(/,/g, "");
    const val = parseFloat(rawNum) * USD_TO_INR_RATE;
    if (val > maxInr) maxInr = Math.round(val);
  }

  // 4. INR / Rs
  const inrMatches = sanitized.matchAll(/(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d+)?)/gi);
  for (const m of inrMatches) {
    const rawNum = m[1].replace(/,/g, "");
    const val = parseFloat(rawNum);
    if (val > maxInr) maxInr = Math.round(val);
  }

  return maxInr;
}

export function classifyHackathon(input: HackathonClassifyInput): HackathonClassifyResult {
  const why: string[] = [];
  const fullText = `${input.title} ${input.description || ""} ${input.prizeText || ""} ${input.eligibilityText || ""}`;

  // 1. Fee checking (Never assume free unless stated or known)
  let feeFree = false;
  let feeReject: string | null = null;

  if (input.isFree === true || input.feeInr === 0) {
    feeFree = true;
  } else if (input.feeText && /\b(?:free|no\s*fee|0\s*fee|free\s*to\s*join|free\s*entry)\b/i.test(input.feeText)) {
    feeFree = true;
  } else if (/\b(?:free\s+to\s+join|free\s+entry|free\s+registration|no\s+fee)\b/i.test(fullText)) {
    feeFree = true;
  }

  // Check paid fee keywords
  const paidMatch = fullText.match(/\b(?:registration\s+fee|participation\s+fee|entry\s+fee|ticket\s+price|pay\s+(?:rs|inr|\$))\b/i);
  if (paidMatch || (input.feeInr && input.feeInr > 0)) {
    feeFree = false;
    feeReject = "Requires registration or entry fee";
  } else if (!feeFree) {
    feeReject = "Fee not stated";
  }

  if (feeFree) {
    why.push("Free to join");
  }

  // 2. India Eligibility & Mode
  let indiaOk = false;
  const isOnline = input.mode === "online" || /\bonline|virtual|remote|global\b/i.test(`${input.mode} ${input.location} ${fullText}`);
  const isIndiaLocation = /\bindia|delhi|mumbai|bengaluru|bangalore|pune|chennai|hyderabad|kolkata|noida|gurugram\b/i.test(
    `${input.location} ${fullText}`
  );

  // Check restricted eligibility (specific college or non-India country)
  const restrictedCollege = /\b(?:students\s+of\s+[A-Za-z0-9\s]+only|open\s+only\s+to\s+[A-Za-z0-9\s]+students)\b/i.test(fullText);
  const restrictedCountry = /\b(?:us\s+residents\s+only|open\s+to\s+us\s+only|canada\s+only|uk\s+only)\b/i.test(fullText);

  if (restrictedCollege) {
    indiaOk = false;
  } else if (restrictedCountry) {
    indiaOk = false;
  } else if (isOnline || isIndiaLocation) {
    indiaOk = true;
    why.push(isOnline ? "Online & open to India" : "In-person event in India");
  }

  // 3. Prizes: Cash, Gadget, Job/Internship
  const cashInr = parseCashPrizeInr(`${input.prizeText || ""} ${input.description || ""}`);
  const hasCash = cashInr > 0;
  if (hasCash) {
    why.push(`Cash prize: ₹${cashInr.toLocaleString("en-IN")}`);
  }

  // Gadgets
  const lowerFull = fullText.toLowerCase();
  const hasGadget = GADGET_WORDS.some((word) => {
    const reg = new RegExp(`\\b${word}\\b`, "i");
    return reg.test(lowerFull);
  });
  if (hasGadget) {
    why.push("Hardware / gadget prizes offered");
  }

  // Job / Internship / PPO
  const hasJob = JOB_WORDS.some((word) => {
    const reg = new RegExp(`\\b${word}\\b`, "i");
    return reg.test(lowerFull);
  });
  if (hasJob) {
    why.push("Job / internship / interview opportunities offered");
  }

  // Certificate only check
  // True if certificates/swag/credits mentioned, but NO cash, NO gadget, and NO job
  const hasAnyRealPrize = hasCash || hasGadget || hasJob;
  const mentionsCertificateOrSwag = /\b(?:certificate|certificates|swag|goodies|stickers|credits|recognition|exposure|networking)\b/i.test(fullText);
  const certificateOnly = mentionsCertificateOrSwag && !hasAnyRealPrize;

  // Final Qualification Determination
  let qualifies = false;
  let rejectReason: string | null = null;

  if (!feeFree) {
    rejectReason = feeReject || "Fee not stated";
  } else if (!indiaOk) {
    rejectReason = restrictedCollege
      ? "Restricted to specific college students"
      : restrictedCountry
      ? "Restricted to foreign residents"
      : "Not open to participants from India";
  } else if (certificateOnly) {
    rejectReason = "Certificate, swag, or credits only without cash, gadget, or job";
  } else if (!hasAnyRealPrize) {
    rejectReason = "No qualifying cash prize, gadget, or job opportunity found";
  } else {
    qualifies = true;
  }

  return {
    qualifies,
    rejectReason,
    hasCash,
    hasGadget,
    hasJob,
    certificateOnly,
    feeFree,
    indiaOk,
    prizeCashInr: cashInr > 0 ? cashInr : undefined,
    why,
  };
}
