import { describe, it, expect } from "vitest";
import { classifyHackathon, parseCashPrizeInr } from "./classify";

describe("parseCashPrizeInr (Prize amount parsing)", () => {
  it("parses lakhs correctly", () => {
    expect(parseCashPrizeInr("Prize pool 5 Lakhs")).toBe(500000);
    expect(parseCashPrizeInr("INR 2.5 Lakh")).toBe(250000);
  });

  it("parses USD amounts using USD_TO_INR_RATE", () => {
    expect(parseCashPrizeInr("$10,000")).toBe(10000 * 86);
    expect(parseCashPrizeInr("USD 1,000 in cash")).toBe(1000 * 86);
  });

  it("returns 0 for cloud credits only", () => {
    expect(parseCashPrizeInr("Prizes worth $10,000 in cloud credits")).toBe(0);
  });
});

describe("classifyHackathon - 30+ Labelled Table-Driven Tests", () => {
  const cases: Array<{
    label: string;
    input: Parameters<typeof classifyHackathon>[0];
    expectedQualifies: boolean;
    expectedRejectSnippet?: string;
    expectedCash?: boolean;
    expectedGadget?: boolean;
    expectedJob?: boolean;
  }> = [
    {
      label: "1. Cash prize in Lakhs, online global, free stated",
      input: {
        title: "AI Innovation Challenge",
        description: "Open worldwide, free to join.",
        prizeText: "Prize pool 5 Lakh",
        mode: "online",
      },
      expectedQualifies: true,
      expectedCash: true,
    },
    {
      label: "2. Win a MacBook gadget prize, free explicitly known",
      input: {
        title: "NextGen Hackathon",
        description: "Win a MacBook Air and Apple AirPods.",
        isFree: true,
        mode: "online",
      },
      expectedQualifies: true,
      expectedGadget: true,
    },
    {
      label: "3. Top 3 teams get internship interviews (job benefit)",
      input: {
        title: "Winter Code Sprint",
        description: "Top 3 teams get internship interviews and PPO opportunities.",
        isFree: true,
        mode: "online",
      },
      expectedQualifies: true,
      expectedJob: true,
    },
    {
      label: "4. Cloud credits only without cash/gadget/job => reject",
      input: {
        title: "Cloud Builder Hack",
        description: "Prizes worth $10,000 in cloud credits.",
        isFree: true,
        mode: "online",
      },
      expectedQualifies: false,
      expectedRejectSnippet: "Certificate, swag, or credits only",
    },
    {
      label: "5. Certificates for all, no cash/gadget => reject",
      input: {
        title: "Student Ideathon",
        description: "Free to join, certificates and stickers for all participants.",
        isFree: true,
        mode: "online",
      },
      expectedQualifies: false,
      expectedRejectSnippet: "Certificate, swag, or credits only",
    },
    {
      label: "6. Registration fee in description => reject",
      input: {
        title: "National Tech Fest",
        description: "Registration fee of Rs 199 per team. Cash prize of 1 Lakh.",
        mode: "online",
      },
      expectedQualifies: false,
      expectedRejectSnippet: "Requires registration or entry fee",
    },
    {
      label: "7. Participation fee explicitly stated => reject",
      input: {
        title: "Annual Coding Contest",
        description: "Participation fee Rs 500.",
        feeInr: 500,
        prizeText: "Cash prize $5,000",
        mode: "online",
      },
      expectedQualifies: false,
      expectedRejectSnippet: "Requires registration or entry fee",
    },
    {
      label: "8. Fee not stated => reject (never assume free)",
      input: {
        title: "Mystery Hack",
        description: "Win a PlayStation 5 and cash prizes.",
        mode: "online",
      },
      expectedQualifies: false,
      expectedRejectSnippet: "Fee not stated",
    },
    {
      label: "9. Restricted to specific college students only => reject",
      input: {
        title: "Campus Code",
        description: "Open to students of IIT Bombay only. Win 2 Lakh.",
        isFree: true,
        mode: "online",
      },
      expectedQualifies: false,
      expectedRejectSnippet: "Restricted to specific college students",
    },
    {
      label: "10. Restricted to US residents only => reject",
      input: {
        title: "US Tech Open",
        description: "US residents only. $50,000 cash prizes.",
        isFree: true,
        mode: "online",
      },
      expectedQualifies: false,
      expectedRejectSnippet: "Restricted to foreign residents",
    },
    {
      label: "11. In-person hackathon in Bangalore, India with cash prize => qualify",
      input: {
        title: "Bengaluru Web3 Buildathon",
        description: "Hosted at Koramangala Bangalore. Free entry.",
        prizeText: "₹3,00,000 pool",
        mode: "in_person",
        location: "Bangalore, India",
      },
      expectedQualifies: true,
      expectedCash: true,
    },
    {
      label: "12. In-person hackathon in London without India connection => reject",
      input: {
        title: "London FinTech Jam",
        description: "Hosted in London UK. Free entry.",
        prizeText: "£5,000 prize",
        mode: "in_person",
        location: "London, UK",
      },
      expectedQualifies: false,
      expectedRejectSnippet: "Not open to participants from India",
    },
    {
      label: "13. Swag and T-shirt only => reject",
      input: {
        title: "Open Source Fest",
        description: "Free to join. T-shirt, goodies, and recognition for all PRs.",
        isFree: true,
        mode: "online",
      },
      expectedQualifies: false,
      expectedRejectSnippet: "Certificate, swag, or credits only",
    },
    {
      label: "14. Fast-track interview opportunity with recruiters => qualify",
      input: {
        title: "Hiring Hackathon",
        description: "Free registration. Top coders receive fast-track interview with tech recruiters.",
        isFree: true,
        mode: "online",
      },
      expectedQualifies: true,
      expectedJob: true,
    },
    {
      label: "15. Win an RTX 4090 GPU (hardware gadget) => qualify",
      input: {
        title: "Deep Learning Sprint",
        description: "Free online hackathon. Win an NVIDIA RTX 4090 GPU.",
        isFree: true,
        mode: "online",
      },
      expectedQualifies: true,
      expectedGadget: true,
    },
    {
      label: "16. iPad and AirPods prizes => qualify",
      input: {
        title: "Mobile App Challenge",
        description: "Free entry. Win an iPad Pro and AirPods.",
        isFree: true,
        mode: "online",
      },
      expectedQualifies: true,
      expectedGadget: true,
    },
    {
      label: "17. Pre-placement offer (PPO) guaranteed for winners => qualify",
      input: {
        title: "FinTech Hack",
        description: "Winners receive direct PPO and pre-placement interviews. Free to join.",
        isFree: true,
        mode: "online",
      },
      expectedQualifies: true,
      expectedJob: true,
    },
    {
      label: "18. Mentorship and networking only without real prize => reject",
      input: {
        title: "Founder Mentorship Weekend",
        description: "Network with VCs and receive mentorship exposure. Free to join.",
        isFree: true,
        mode: "online",
      },
      expectedQualifies: false,
      expectedRejectSnippet: "Certificate, swag, or credits only",
    },
    {
      label: "19. INR 10 Lakh cash prize, in-person Delhi => qualify",
      input: {
        title: "Delhi Developer League",
        description: "In-person at Delhi. Free entry.",
        prizeText: "INR 10 Lakh cash prize",
        mode: "in_person",
        location: "Delhi, India",
      },
      expectedQualifies: true,
      expectedCash: true,
    },
    {
      label: "20. Online Devpost hackathon with $50,000 cash pool => qualify",
      input: {
        title: "Global AI Agent Hackathon",
        description: "Online and open to all countries. Free registration.",
        prizeText: "$50,000 in cash",
        isFree: true,
        mode: "online",
      },
      expectedQualifies: true,
      expectedCash: true,
    },
    {
      label: "21. Cash prize in Crore => qualify",
      input: {
        title: "Smart India Hackathon",
        description: "Free registration for college teams. All-India event.",
        prizeText: "1 Crore total prizes",
        mode: "hybrid",
        location: "India",
      },
      expectedQualifies: true,
      expectedCash: true,
    },
    {
      label: "22. Raspberry Pi hardware prize => qualify",
      input: {
        title: "IoT Maker Hack",
        description: "Build embedded systems. Winners receive Raspberry Pi 5 starter kits. Free to join.",
        isFree: true,
        mode: "online",
      },
      expectedQualifies: true,
      expectedGadget: true,
    },
    {
      label: "23. Job offer from organizer => qualify",
      input: {
        title: "Startup Hiring Sprint",
        description: "Finalists get full-time job offer. Free registration.",
        isFree: true,
        mode: "online",
      },
      expectedQualifies: true,
      expectedJob: true,
    },
    {
      label: "24. Ticket price mentioned => reject",
      input: {
        title: "Game Jam Weekend",
        description: "Ticket price: $10. Win $1,000.",
        mode: "online",
      },
      expectedQualifies: false,
      expectedRejectSnippet: "Requires registration or entry fee",
    },
    {
      label: "25. Hybrid event in Pune with cash prize => qualify",
      input: {
        title: "Pune Tech Conclave",
        description: "Hybrid event in Pune. Free entry.",
        prizeText: "₹1,50,000 cash",
        mode: "hybrid",
        location: "Pune, India",
      },
      expectedQualifies: true,
      expectedCash: true,
    },
    {
      label: "26. Meta Quest 3 VR headset prize => qualify",
      input: {
        title: "Spatial Computing Hack",
        description: "Win a Meta Quest 3 VR headset. Free to join online.",
        isFree: true,
        mode: "online",
      },
      expectedQualifies: true,
      expectedGadget: true,
    },
    {
      label: "27. In-person event in Hyderabad with internship opportunities => qualify",
      input: {
        title: "Hyderabad AI Summit",
        description: "Top performers receive 6-month internship opportunities. Free entry.",
        mode: "in_person",
        location: "Hyderabad, India",
      },
      expectedQualifies: true,
      expectedJob: true,
    },
    {
      label: "28. Free explicitly false with fee in INR => reject",
      input: {
        title: "Commercial Hackathon",
        description: "Win 2 Lakh cash.",
        feeInr: 250,
        mode: "online",
      },
      expectedQualifies: false,
      expectedRejectSnippet: "Requires registration or entry fee",
    },
    {
      label: "29. Canada only residency restriction => reject",
      input: {
        title: "Maple AI Hackathon",
        description: "Canada only participants. Win $5,000 cash.",
        isFree: true,
        mode: "online",
      },
      expectedQualifies: false,
      expectedRejectSnippet: "Restricted to foreign residents",
    },
    {
      label: "30. PlayStation 5 console prize => qualify",
      input: {
        title: "Game Developers Sprint",
        description: "Win a Sony PS5 console. Free registration online.",
        isFree: true,
        mode: "online",
      },
      expectedQualifies: true,
      expectedGadget: true,
    },
  ];

  for (const c of cases) {
    it(c.label, () => {
      const res = classifyHackathon(c.input);
      expect(res.qualifies).toBe(c.expectedQualifies);
      if (c.expectedRejectSnippet) {
        expect(res.rejectReason).toContain(c.expectedRejectSnippet);
      }
      if (c.expectedCash !== undefined) {
        expect(res.hasCash).toBe(c.expectedCash);
      }
      if (c.expectedGadget !== undefined) {
        expect(res.hasGadget).toBe(c.expectedGadget);
      }
      if (c.expectedJob !== undefined) {
        expect(res.hasJob).toBe(c.expectedJob);
      }
    });
  }
});
