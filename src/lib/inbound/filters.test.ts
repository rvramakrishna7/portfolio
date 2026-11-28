import { describe, it, expect } from "vitest";
import { detectScam, batchEligibility } from "./filters";

describe("detectScam filter (at least 15 labelled cases)", () => {
  const cases: Array<{ label: string; text: string; expectedScam: boolean }> = [
    {
      label: "Registration fee required",
      text: "Software Engineer Fresher hiring! Registration fee of Rs 500 applies.",
      expectedScam: true,
    },
    {
      label: "Processing fee required",
      text: "Immediate opening for Junior Developer. Pay processing fee 999 to start.",
      expectedScam: true,
    },
    {
      label: "Security deposit required",
      text: "Remote Data Analyst: Refundable security deposit of Rs 2000 before onboarding.",
      expectedScam: true,
    },
    {
      label: "Training fee charged",
      text: "Full Stack Internship with training fee of 4999 INR.",
      expectedScam: true,
    },
    {
      label: "Buy a course to get placed",
      text: "Guaranteed placement after you buy a course from our academy.",
      expectedScam: true,
    },
    {
      label: "Earn Rs 1000 per day from home scheme",
      text: "Earn Rs 1500 per day from home by doing simple online tasks!",
      expectedScam: true,
    },
    {
      label: "100% placement guarantee claim",
      text: "Join our program with 100% placement guarantee in top MNCs.",
      expectedScam: true,
    },
    {
      label: "No interview direct hiring",
      text: "Hiring Freshers! No interview required, direct joining letter.",
      expectedScam: true,
    },
    {
      label: "Typing / data entry daily income",
      text: "Typing work available from home. Daily income of Rs 800 guaranteed.",
      expectedScam: true,
    },
    {
      label: "Like and subscribe earning scheme",
      text: "Earn Rs 50 per task: YouTube like and subscribe to earn daily income.",
      expectedScam: true,
    },
    {
      label: "Crypto trading or forex signal",
      text: "Earn with our crypto trading signals group. Make profit daily.",
      expectedScam: true,
    },
    {
      label: "Color prediction or betting scam",
      text: "Color prediction app promotion: make easy money online.",
      expectedScam: true,
    },
    {
      label: "Applying only through WhatsApp with no company link",
      text: "Looking for Node.js developer. Send your resume to whatsapp +919876543210 immediately.",
      expectedScam: true,
    },
    {
      label: "Applying only through Telegram DM with no company link",
      text: "Python intern needed. DM @techrecruiter2026 on Telegram to apply.",
      expectedScam: true,
    },
    {
      label: "HR on free Gmail with no external company website",
      text: "Hiring React developer. Send CV to hr.recruitment.team99@gmail.com.",
      expectedScam: true,
    },
    {
      label: "Legitimate job with company link and HR contact",
      text: "Stripe is hiring Software Engineers in Bangalore. Apply at https://stripe.com/jobs/123 or contact hiring@stripe.com.",
      expectedScam: false,
    },
    {
      label: "Legitimate job with official careers portal",
      text: "Google is hiring Software Engineer University Graduate 2026. Apply here: https://careers.google.com/jobs/results/456.",
      expectedScam: false,
    },
    {
      label: "Legitimate startup role on Wellfound/Greenhouse",
      text: "Acme Corp is hiring Frontend Interns (Remote, India). Apply via https://boards.greenhouse.io/acme/jobs/789.",
      expectedScam: false,
    },
  ];

  for (const c of cases) {
    it(c.label, () => {
      const result = detectScam(c.text);
      if (c.expectedScam) {
        expect(result).not.toBeNull();
      } else {
        expect(result).toBeNull();
      }
    });
  }
});

describe("batchEligibility filter (at least 15 labelled cases)", () => {
  const cases: Array<{
    label: string;
    text: string;
    expectedStatus: "eligible" | "not_eligible" | "unknown";
    expectedEligible: boolean;
  }> = [
    {
      label: "Explicit 'Batch: 2020, 2021, 2022' excludes 2026",
      text: "Hiring SDE 1. Batch: 2020, 2021, 2022. Apply now.",
      expectedStatus: "not_eligible",
      expectedEligible: false,
    },
    {
      label: "Explicit '2024 batch' excludes 2026",
      text: "Capgemini is hiring for 2024 batch graduates only.",
      expectedStatus: "not_eligible",
      expectedEligible: false,
    },
    {
      label: "Explicit '2023 and 2024 passouts' excludes 2026",
      text: "TCS Off Campus Drive for 2023 and 2024 passouts.",
      expectedStatus: "not_eligible",
      expectedEligible: false,
    },
    {
      label: "'2025 or earlier' excludes 2026",
      text: "Candidates passing out in 2025 or earlier are eligible.",
      expectedStatus: "not_eligible",
      expectedEligible: false,
    },
    {
      label: "'2026 or earlier' includes 2026",
      text: "Freshers graduating in 2026 or earlier can apply.",
      expectedStatus: "eligible",
      expectedEligible: true,
    },
    {
      label: "Explicit 'Batch: 2024, 2025, 2026' includes 2026",
      text: "Accenture hiring ASE. Batch: 2024, 2025, 2026.",
      expectedStatus: "eligible",
      expectedEligible: true,
    },
    {
      label: "'2026 batch' explicitly targets 2026",
      text: "Amazon University Hiring: 2026 batch Software Development Engineer.",
      expectedStatus: "eligible",
      expectedEligible: true,
    },
    {
      label: "'2026+' includes 2026 and future batches",
      text: "Internship open for 2026+ passouts.",
      expectedStatus: "eligible",
      expectedEligible: true,
    },
    {
      label: "'2027+' excludes 2026",
      text: "Pre-final year internship for 2027+ batch only.",
      expectedStatus: "not_eligible",
      expectedEligible: false,
    },
    {
      label: "'all batches' is eligible",
      text: "Startup hiring Frontend Developer. Open for all batches.",
      expectedStatus: "eligible",
      expectedEligible: true,
    },
    {
      label: "'any batch' is eligible",
      text: "Remote AI Engineer: freshers from any batch can apply.",
      expectedStatus: "eligible",
      expectedEligible: true,
    },
    {
      label: "Range '2022 - 2025' excludes 2026",
      text: "Eligible batches: 2022 - 2025 graduates.",
      expectedStatus: "not_eligible",
      expectedEligible: false,
    },
    {
      label: "Range '2024 - 2026' includes 2026",
      text: "Year of passing: 2024 to 2026.",
      expectedStatus: "eligible",
      expectedEligible: true,
    },
    {
      label: "Slash-separated '2024 / 2025' excludes 2026",
      text: "Eligibility: 2024 / 2025 passout candidates.",
      expectedStatus: "not_eligible",
      expectedEligible: false,
    },
    {
      label: "No batch or graduation year specified returns unknown (eligible)",
      text: "Infosys is hiring Junior Programmer. Good knowledge of Java and SQL required. Link: https://careers.infosys.com",
      expectedStatus: "unknown",
      expectedEligible: true,
    },
    {
      label: "'2026 passout' standalone phrase",
      text: "Exclusive drive for 2026 passout students.",
      expectedStatus: "eligible",
      expectedEligible: true,
    },
  ];

  for (const c of cases) {
    it(c.label, () => {
      const res = batchEligibility(c.text, 2026);
      expect(res.status).toBe(c.expectedStatus);
      expect(res.eligible).toBe(c.expectedEligible);
      if (res.status === "not_eligible") {
        expect(res.reason).toMatch(/Batch not eligible/);
      }
    });
  }
});
