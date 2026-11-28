import { GRAD_YEAR } from "../../config/job-profile";

export interface BatchEligibilityResult {
  eligible: boolean;
  status: "eligible" | "not_eligible" | "unknown";
  reason?: string;
}

/**
 * Pure filter to detect job scams or fee-demanding posts.
 * Returns a short reason if flagged, or null if clean.
 */
export function detectScam(text: string): string | null {
  if (!text || !text.trim()) return null;
  const lower = text.toLowerCase();

  // 1. Any request for money / fees
  if (
    /\b(registration\s+fee|processing\s+fee|security\s+deposit|training\s+fee|refundable\s+deposit|buy\s+(?:a\s+)?course)\b/i.test(lower) ||
    /\bpay\s+(?:rs\.?|inr|\$)?\s*\d+/i.test(lower) ||
    /\b(?:fee|charge)\s*:\s*(?:rs\.?|inr|\$)?\s*\d+/i.test(lower)
  ) {
    return "Request for money or fee";
  }

  // 2. "earn Rs N per day or week from home"
  if (
    /earn\s+(?:rs\.?|inr|\$)?\s*\d+[\d,]*\s*(?:to\s*\d+[\d,]*)?\s*(?:per|\/)\s*(?:day|week|month)\s*(?:from\s*home)?/i.test(lower) ||
    /(?:daily\s+earning|earn\s+daily).*(?:rs\.?|inr|\$)?\s*\d+/i.test(lower)
  ) {
    return "Work-from-home earning scheme";
  }

  // 3. Guaranteed job or "100% placement"
  if (
    /\b100%\s*(?:job\s*)?(?:placement|guarantee)\b/i.test(lower) ||
    /\bguaranteed\s*(?:job|placement|selection)\b/i.test(lower)
  ) {
    return "Guaranteed placement claim";
  }

  // 4. "no interview"
  if (
    /\bno\s+interview\b/i.test(lower) ||
    /\bwithout\s+(?:any\s+)?interview\b/i.test(lower) ||
    /\bdirect\s+selection\s+without\s+interview\b/i.test(lower)
  ) {
    return "No interview claim";
  }

  // 5. Typing or data entry work with daily income
  if (
    /\b(?:typing|data\s*entry|form\s*filling|sms\s*sending)\b/i.test(lower) &&
    /\b(?:daily\s*(?:income|payment|payout)|earn\s*(?:daily|rs)|per\s*page)\b/i.test(lower)
  ) {
    return "Typing / data entry daily earning scheme";
  }

  // 6. Like, subscribe, or task-based earning
  if (
    /\b(?:like\s*(?:and|&)\s*subscribe|youtube\s*like|telegram\s*task|review\s*task|rating\s*task)\b/i.test(lower) ||
    (/(?:like|subscribe|watch\s*video).*(?:earn|daily\s*task|per\s*task)/i.test(lower) && /\b(?:earn|rs|inr|profit)\b/i.test(lower))
  ) {
    return "Task-based or like/subscribe earning scheme";
  }

  // 7. Crypto, forex, betting
  if (
    /\b(?:crypto|cryptocurrency|forex|betting|casino|color\s*prediction|trading\s*signals?|binary\s*options?)\b/i.test(lower)
  ) {
    return "Crypto, forex, or betting scheme";
  }

  // 8. Applying ONLY through personal WhatsApp number or Telegram username with no company link
  const hasExternalCompanyUrl = /(?:https?:\/\/)(?!(?:t\.me|wa\.me|api\.whatsapp\.com|telegram\.me))\S+/i.test(text);
  const mentionsWhatsAppOnly = /\b(?:whatsapp|wa\.me|send\s*(?:your\s*)?resume\s*to\s*(?:whatsapp|\+?91\d{10}))\b/i.test(lower);
  const mentionsTelegramDmOnly = /\b(?:dm\s+(?:me|@\w+)|dm\s+on\s+telegram|contact\s+@\w+|msg\s+@\w+|telegram\s*:\s*@\w+)\b/i.test(lower);

  if (!hasExternalCompanyUrl && (mentionsWhatsAppOnly || mentionsTelegramDmOnly)) {
    return "Application only through personal WhatsApp/Telegram";
  }

  // 9. HR contact only on gmail/yahoo with no company link
  const hasFreeEmail = /\b[A-Za-z0-9._%+-]+@(gmail|yahoo|hotmail|outlook)\.com\b/i.test(text);
  if (hasFreeEmail && !hasExternalCompanyUrl) {
    return "HR contact only on free email with no company link";
  }

  return null;
}

/**
 * Pure filter to check candidate batch / graduation year eligibility.
 */
export function batchEligibility(
  text: string,
  gradYear: number = GRAD_YEAR
): BatchEligibilityResult {
  if (!text || !text.trim()) {
    return { eligible: true, status: "unknown" };
  }

  const lower = text.toLowerCase();

  // Explicit "all batches" / "any batch"
  if (
    /\b(all\s+batches|any\s+batch|any\s+passout|open\s+for\s+all\s+batches|no\s+batch\s+bar)\b/i.test(lower)
  ) {
    return { eligible: true, status: "eligible" };
  }

  // Check for "YYYY or earlier" or "YYYY and earlier"
  const earlierMatch = lower.match(/\b(20\d\d)\s*(?:or|and)\s*(?:earlier|before)\b/i);
  if (earlierMatch) {
    const maxYear = parseInt(earlierMatch[1], 10);
    if (gradYear <= maxYear) {
      return { eligible: true, status: "eligible" };
    } else {
      return {
        eligible: false,
        status: "not_eligible",
        reason: `Batch not eligible: ${maxYear} or earlier`,
      };
    }
  }

  // Check for "YYYY or later" / "YYYY+" / "YYYY and above"
  const plusMatch = lower.match(/\b(20\d\d)\s*(?:\+|or\s*(?:later|after)|and\s*above)(?:[^\d]|$)/i);
  if (plusMatch) {
    const minYear = parseInt(plusMatch[1], 10);
    if (gradYear >= minYear) {
      return { eligible: true, status: "eligible" };
    } else {
      return {
        eligible: false,
        status: "not_eligible",
        reason: `Batch not eligible: ${minYear}+`,
      };
    }
  }

  const extractedYears = new Set<number>();
  let match: RegExpExecArray | null;

  // Multi-year conjunctions, e.g. "2023 and 2024 passouts", "2023, 2024 & 2025 batch"
  const multiBatchRegex = /\b(20\d\d(?:\s*(?:,|and|\/|&)\s*20\d\d)+)\s*(?:batch(?:es)?|passout(?:s)?|graduates?|passing\s*out)?\b/gi;
  while ((match = multiBatchRegex.exec(lower)) !== null) {
    const list = match[1].match(/\b20\d\d\b/g);
    if (list) {
      for (const y of list) extractedYears.add(parseInt(y, 10));
    }
  }

  // Header patterns like "Batch: 2022, 2023", "Passouts: 2024"
  const batchSectionRegex =
    /(?:batch(?:es)?|passout(?:s)?|passing\s+out|graduat(?:es|ing|ion)|yop|year\s+of\s+passing)\s*[:\-\s]\s*([^\n\r.]+)/gi;

  while ((match = batchSectionRegex.exec(lower)) !== null) {
    const segment = match[1];
    const rangeMatch = segment.match(/\b(20\d\d)\s*(?:-|to)\s*(20\d\d)\b/);
    if (rangeMatch) {
      const start = parseInt(rangeMatch[1], 10);
      const end = parseInt(rangeMatch[2], 10);
      for (let y = Math.min(start, end); y <= Math.max(start, end); y++) {
        extractedYears.add(y);
      }
    }

    const years = segment.match(/\b(20\d\d)\b/g);
    if (years) {
      for (const y of years) {
        extractedYears.add(parseInt(y, 10));
      }
    }
  }

  // Standalone phrases like "2024 batch", "2025 passouts"
  const standaloneRegex = /\b(20\d\d)\s*(?:batch|passout|pass-out|graduates|passing\s*out)\b/gi;
  while ((match = standaloneRegex.exec(lower)) !== null) {
    extractedYears.add(parseInt(match[1], 10));
  }

  if (extractedYears.size === 0) {
    return { eligible: true, status: "unknown" };
  }

  const sortedYears = Array.from(extractedYears).sort((a, b) => a - b);
  if (extractedYears.has(gradYear)) {
    return { eligible: true, status: "eligible" };
  }

  return {
    eligible: false,
    status: "not_eligible",
    reason: `Batch not eligible: listed ${sortedYears.join(", ")}`,
  };
}
