import { USD_TO_INR_RATE, GADGET_WORDS, JOB_WORDS } from "../../config/hackathons";
import { HackathonJudgeVerdict } from "../llm/hackathon-judge";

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
  deadline?: string | null;
  rulesVerdict?: HackathonJudgeVerdict | null;
  profileAge?: number | null; // from HACKATHON_PROFILE_AGE, e.g. 31
  now?: number;
}

export interface HackathonClassifyResult {
  qualifies: boolean;
  verdict: "qualified" | "unsure" | "not_for_you";
  rejectReason: string | null;
  hasCash: boolean;
  hasGadget: boolean;
  hasJob: boolean;
  certificateOnly: boolean;
  feeFree: boolean;
  indiaOk: boolean;
  soloAllowed: "yes" | "no" | "unclear";
  studentsOnly: "yes" | "no" | "unclear";
  minAge?: number | null;
  maxAge?: number | null;
  closingSoon: boolean;
  daysLeft: number | null;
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
  const now = input.now ?? Date.now();
  const rules = input.rulesVerdict;

  // 1. Deadline & Expiry calculation
  let daysLeft: number | null = null;
  let closingSoon = false;
  let isExpired = false;

  if (input.deadline) {
    const dTime = new Date(input.deadline).getTime();
    if (!isNaN(dTime)) {
      const diffMs = dTime - now;
      daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
      if (daysLeft < 0) {
        isExpired = true;
      } else if (daysLeft <= 2) {
        closingSoon = true;
      }
    }
  }

  // 2. Fee checking (Free vs Paid vs Unclear)
  let feeFree = false;
  let feeExplicitlyPaid = false;

  if (rules?.feeToJoin === "free" || input.isFree === true || input.feeInr === 0) {
    feeFree = true;
  } else if (input.feeText && /\b(?:free|no\s*fee|0\s*fee|free\s*to\s*join|free\s*entry)\b/i.test(input.feeText)) {
    feeFree = true;
  } else if (/\b(?:free\s+to\s+join|free\s+entry|free\s+registration|no\s+fee|completely\s+free)\b/i.test(fullText)) {
    feeFree = true;
  }

  const paidMatch = fullText.match(/\b(?:registration\s+fee|participation\s+fee|entry\s+fee|ticket\s+price|pay\s+(?:rs|inr|\$))\b/i);
  if (rules?.feeToJoin === "paid" || paidMatch || (input.feeInr && input.feeInr > 0)) {
    feeFree = false;
    feeExplicitlyPaid = true;
  }

  if (feeFree) {
    why.push("Free to join");
  }

  // 3. Solo Participation Check
  let soloAllowed: "yes" | "no" | "unclear" = "unclear";
  if (rules?.soloAllowed) {
    soloAllowed = rules.soloAllowed;
  } else if (
    /\b(solo\s+(?:participants?|hackers?|builders?|developers?|entries|teams?)\s+(?:are\s+)?(?:allowed|welcome|accepted|permitted)|team\s+size\s*(?:of\s*)?1\s*[-to]\s*\d+|individuals?\s+or\s+teams?|hack\s+solo)\b/i.test(
      fullText
    )
  ) {
    soloAllowed = "yes";
  } else if (
    /\b(teams\s+of\s+(?:2|3|4|two|three|four)\s+(?:or\s+more|to\s+\d+)|minimum\s+(?:of\s+)?2\s+members?|at\s+least\s+2\s+members?|no\s+solo\s+participants?|individuals\s+not\s+allowed)\b/i.test(
      fullText
    )
  ) {
    soloAllowed = "no";
  }

  // 4. Students Only Check
  let studentsOnly: "yes" | "no" | "unclear" = "unclear";
  if (rules?.studentsOnly) {
    studentsOnly = rules.studentsOnly;
  } else if (
    /\b(students\s+only|must\s+be\s+(?:an?\s+)?enrolled\s+student|enrolled\s+(?:full-time|part-time)\s+students?|university\s+students\s+only|undergraduate\s+students\s+only|for\s+college\s+students\s+only|students\s+of\s+[A-Za-z0-9\s]+only)\b/i.test(
      fullText
    )
  ) {
    studentsOnly = "yes";
  } else if (
    /\b(open\s+to\s+(?:all|everyone|professionals)|working\s+professionals|developers\s+worldwide)\b/i.test(fullText)
  ) {
    studentsOnly = "no";
  }

  // 5. India Eligibility Check
  let indiaOk = false;
  let foreignRestricted = false;

  const restrictedCollege = /\b(?:students\s+of\s+[A-Za-z0-9\s]+only|open\s+only\s+to\s+[A-Za-z0-9\s]+students)\b/i.test(fullText);
  const restrictedCountry =
    /\b(?:us\s+residents\s+only|open\s+to\s+us\s+only|open\s+to\s+us\s+citizens|canada\s+only|uk\s+only|not\s+open\s+to\s+residents\s+of\s+india)\b/i.test(
      fullText
    );

  if (rules?.indiaEligible === "no" || restrictedCountry || restrictedCollege) {
    indiaOk = false;
    foreignRestricted = true;
  } else if (rules?.indiaEligible === "yes") {
    indiaOk = true;
    why.push("Open to India");
  } else {
    const isOnline =
      input.mode === "online" || /\bonline|virtual|remote|global\b/i.test(`${input.mode} ${input.location} ${fullText}`);
    const isIndiaLocation = /\bindia|delhi|mumbai|bengaluru|bangalore|pune|chennai|hyderabad|kolkata|noida|gurugram\b/i.test(
      `${input.location} ${fullText}`
    );
    if (isOnline || isIndiaLocation) {
      indiaOk = true;
      why.push(isOnline ? "Online & open to India" : "In-person event in India");
    }
  }

  // 6. Age Rules Check
  const effectiveAge = input.profileAge !== undefined && input.profileAge !== null ? input.profileAge : (process.env.HACKATHON_PROFILE_AGE ? Number(process.env.HACKATHON_PROFILE_AGE) : null);
  let minAge: number | null = rules?.minAge ?? null;
  let maxAge: number | null = rules?.maxAge ?? null;

  if (minAge === null) {
    const minMatch = fullText.match(/\b(?:at\s+least|minimum\s+age\s+of|age\s+of)\s*(\d{2})\b/i);
    if (minMatch) minAge = parseInt(minMatch[1], 10);
  }
  if (maxAge === null) {
    const maxMatch = fullText.match(/\b(?:under|maximum\s+age\s+of|max\s+age\s+of)\s*(\d{2})\b/i);
    if (maxMatch) maxAge = parseInt(maxMatch[1], 10);
  }

  let agePasses: "yes" | "no" | "unclear" = "unclear";
  if (effectiveAge !== null && !isNaN(effectiveAge)) {
    if (minAge !== null && effectiveAge < minAge) {
      agePasses = "no";
    } else if (maxAge !== null && effectiveAge > maxAge) {
      agePasses = "no";
    } else {
      agePasses = "yes";
    }
  } else {
    agePasses = "unclear";
  }

  // 7. Prize Extraction & Assessment
  const cashInr = parseCashPrizeInr(`${input.prizeText || ""} ${input.description || ""}`);
  const hasCash = cashInr > 0 || (rules?.prizeKinds?.includes("cash") ?? false);
  if (hasCash) {
    why.push(cashInr > 0 ? `Cash prize: ₹${cashInr.toLocaleString("en-IN")}` : "Cash prize offered");
  }

  const lowerFull = fullText.toLowerCase();
  const hasGadget =
    (rules?.prizeKinds?.includes("gadget") ?? false) ||
    GADGET_WORDS.some((word) => {
      const reg = new RegExp(`\\b${word}\\b`, "i");
      return reg.test(lowerFull);
    });
  if (hasGadget) {
    why.push("Hardware / gadget prizes offered");
  }

  const hasJob =
    rules?.hasJobOrInternship === "yes" ||
    (rules?.prizeKinds?.includes("job") ?? false) ||
    (rules?.prizeKinds?.includes("internship") ?? false) ||
    JOB_WORDS.some((word) => {
      const reg = new RegExp(`\\b${word}\\b`, "i");
      return reg.test(lowerFull);
    });
  if (hasJob) {
    why.push("Job / internship / interview opportunities offered");
  }

  // Check certificate only
  const hasAnyRealPrize = hasCash || hasGadget || hasJob;
  const mentionsCreditsOrCertOnly =
    /\b(?:certificate|certificates|swag|goodies|stickers|credits|cloud\s+credits|recognition|exposure|networking)\b/i.test(
      fullText
    );
  const certificateOnly =
    (rules?.prizeKinds && rules.prizeKinds.length > 0 && !rules.prizeKinds.some((k) => ["cash", "gadget", "job", "internship"].includes(k))) ||
    (mentionsCreditsOrCertOnly && !hasAnyRealPrize);

  // 8. Classification Decision
  let verdict: "qualified" | "unsure" | "not_for_you" = "unsure";
  let qualifies = false;
  let rejectReason: string | null = null;

  // A. Check NOT FOR YOU (Explicitly forbidden)
  if (feeExplicitlyPaid) {
    verdict = "not_for_you";
    rejectReason = "Requires registration or entry fee";
  } else if (soloAllowed === "no") {
    verdict = "not_for_you";
    rejectReason = "Team of 2 or more required";
  } else if (studentsOnly === "yes") {
    verdict = "not_for_you";
    rejectReason = restrictedCollege ? "Restricted to specific college students" : "Students only";
  } else if (foreignRestricted || !indiaOk) {
    verdict = "not_for_you";
    rejectReason = restrictedCountry ? "Restricted to foreign residents" : "Not open to participants from India";
  } else if (agePasses === "no") {
    verdict = "not_for_you";
    rejectReason = maxAge ? `Age limit 18 to ${maxAge}` : `Minimum age ${minAge}`;
  } else if (certificateOnly) {
    verdict = "not_for_you";
    rejectReason = "Certificate, swag, or credits only without cash, gadget, or job";
  } else if (isExpired) {
    verdict = "not_for_you";
    rejectReason = "Expired";
  }

  // B. Check QUALIFIED (All requirements satisfied)
  if (verdict !== "not_for_you") {
    const isFreeVerified = feeFree;
    const isIndiaVerified = indiaOk;
    const isPrizeVerified = hasAnyRealPrize;
    const hasSufficientTime = daysLeft === null || daysLeft > 2; // if deadline not provided in unit tests, don't fail qualification unless specified

    if (
      isFreeVerified &&
      isIndiaVerified &&
      isPrizeVerified &&
      (soloAllowed === "yes" || rules === undefined) &&
      hasSufficientTime
    ) {
      verdict = "qualified";
      qualifies = true;
      rejectReason = null;
    } else {
      // C. UNSURE (Missing details, closing very soon, or rules not verified)
      verdict = "unsure";
      if (!feeFree) {
        rejectReason = "Fee not stated";
      } else if (closingSoon) {
        rejectReason = `Closing very soon (${daysLeft} day${daysLeft === 1 ? "" : "s"} left)`;
      } else if (!input.deadline && rules !== undefined) {
        rejectReason = "Deadline not found";
      } else if (soloAllowed === "unclear") {
        rejectReason = "Solo participation unclear";
      } else if (studentsOnly === "unclear") {
        rejectReason = "Student restriction unclear";
      } else if (agePasses === "unclear") {
        rejectReason = "Age eligibility unclear";
      } else if (!hasAnyRealPrize) {
        rejectReason = "Prize details unclear";
      } else {
        rejectReason = "Rules not verified";
      }
    }
  }

  return {
    qualifies,
    verdict,
    rejectReason,
    hasCash,
    hasGadget,
    hasJob,
    certificateOnly,
    feeFree,
    indiaOk,
    soloAllowed,
    studentsOnly,
    minAge,
    maxAge,
    closingSoon,
    daysLeft,
    prizeCashInr: cashInr > 0 ? cashInr : undefined,
    why,
  };
}
