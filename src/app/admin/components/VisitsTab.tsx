export interface VisitItem {
  code: string;
  visited_at: string;
  is_bot: boolean;
  country: string | null;
  job_title?: string;
  job_company?: string;
}

interface VisitsTabProps {
  isLoadingVisits: boolean;
  visitsList: VisitItem[];
}

export function VisitsTab({ isLoadingVisits, visitsList }: VisitsTabProps) {
  return (
    <div className="admin-visits-section" aria-label="Privacy-preserving visits">
      {isLoadingVisits && (
        <div className="admin-loading-indicator">
          <p>Loading visits...</p>
        </div>
      )}

      {!isLoadingVisits && visitsList.length === 0 && (
        <div className="admin-empty-card">
          <h3>No visits recorded</h3>
          <p>Visits with referral tags and device types will show here with zero cookies or tracking.</p>
        </div>
      )}

      {!isLoadingVisits && visitsList.length > 0 && (
        <div className="admin-visits-table-wrapper" style={{ overflowX: "auto" }}>
          <table className="admin-visits-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border)", textAlign: "left" }}>
                <th style={{ padding: "8px 12px" }}>Code</th>
                <th style={{ padding: "8px 12px" }}>Job / Company</th>
                <th style={{ padding: "8px 12px" }}>Time</th>
                <th style={{ padding: "8px 12px" }}>Type</th>
                <th style={{ padding: "8px 12px" }}>Country</th>
              </tr>
            </thead>
            <tbody>
              {visitsList.map((v, idx) => (
                <tr key={`${v.code}-${v.visited_at}-${idx}`} style={{ borderBottom: "1px solid var(--border)" }}>
                  <td style={{ padding: "8px 12px", fontFamily: "monospace" }}>/r/{v.code}</td>
                  <td style={{ padding: "8px 12px" }}>{v.job_title ? `${v.job_title} (${v.job_company || "Unknown"})` : "Unknown draft"}</td>
                  <td style={{ padding: "8px 12px" }}>{new Date(v.visited_at).toLocaleString()}</td>
                  <td style={{ padding: "8px 12px" }}>
                    <span className={`badge-visit-type ${v.is_bot ? "bot" : "human"}`}>
                      {v.is_bot ? "Crawler / Bot" : "Human"}
                    </span>
                  </td>
                  <td style={{ padding: "8px 12px" }}>{v.country || "n/a"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
