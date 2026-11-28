import { useState, useEffect } from "react";
import { TabKey } from "../types";

export function useAdminVisits(activeTab: TabKey) {
  const [visitsList, setVisitsList] = useState<
    Array<{ code: string; visited_at: string; is_bot: boolean; country: string | null; job_title?: string; job_company?: string }>
  >([]);
  const [isLoadingVisits, setIsLoadingVisits] = useState(false);

  useEffect(() => {
    if (activeTab === "visits" || activeTab === "outreach") {
      let ignore = false;
      const load = async () => {
        setIsLoadingVisits(true);
        try {
          const res = await fetch("/api/admin/visits");
          if (res.ok) {
            const data = await res.json();
            if (!ignore) {
              setVisitsList(data.visits || []);
            }
          }
        } catch {
          // Ignore
        } finally {
          if (!ignore) setIsLoadingVisits(false);
        }
      };
      load();
      return () => {
        ignore = true;
      };
    }
  }, [activeTab]);

  return {
    visitsList,
    isLoadingVisits,
  };
}
