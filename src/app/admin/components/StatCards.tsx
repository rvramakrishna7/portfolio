import { StatItem } from "../types";

interface StatCardsProps {
  stats: {
    jobsFound: number;
    newToday: number;
    applied: number;
    replies: number;
    visits: number;
  };
}

export function StatCards({ stats }: StatCardsProps) {
  const statItems: StatItem[] = [
    { id: "jobs-found", label: "Jobs found", value: stats.jobsFound, hint: "Total indexed opportunities" },
    { id: "new-today", label: "New today", value: stats.newToday, hint: "Ingested in the last 24 hours" },
    { id: "applied", label: "Applied", value: stats.applied, hint: "Applications submitted" },
    { id: "replies", label: "Replies", value: stats.replies, hint: "Responses from recruiters" },
    { id: "visits", label: "Portfolio visits", value: stats.visits, hint: "Tracked portfolio inbound views" },
  ];

  return (
    <section className="admin-stats-section" aria-label="Key metrics">
      <h2 className="sr-only">Key Metrics</h2>
      <div className="admin-stats-grid">
        {statItems.map((stat) => (
          <div key={stat.id} className="admin-stat-card">
            <span className="admin-stat-num">{stat.value}</span>
            <span className="admin-stat-label">{stat.label}</span>
            <span className="admin-stat-hint">{stat.hint}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
