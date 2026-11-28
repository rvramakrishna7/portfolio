export interface RawHackathonItem {
  source: string;
  externalId: string;
  title: string;
  organizer?: string;
  url: string;
  mode?: "online" | "in_person" | "hybrid" | "unknown";
  location?: string;
  feeText?: string;
  isFree?: boolean;
  feeInr?: number;
  prizeText?: string;
  description?: string;
  deadline?: string;
  startsAt?: string;
  endsAt?: string;
  eligibilityText?: string;
  raw?: Record<string, unknown>;
}
