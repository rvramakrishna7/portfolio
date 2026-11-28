import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TabKey, NAV_ITEMS } from "../types";
import { Icon } from "./icons";

interface AdminHeaderProps {
  activeTab: TabKey;
  setActiveTab: (tab: TabKey) => void;
  handleLogout: () => void;
  isLoggingOut: boolean;
  unreadCount?: number;
}

export function AdminHeader({
  activeTab,
  setActiveTab,
  handleLogout,
  isLoggingOut,
  unreadCount = 0,
}: AdminHeaderProps) {
  return (
    <header className="admin-calm-head">
      <div className="admin-calm-head-left">
        <div className="admin-brand sr-only">
          <h1>Ramakrishna Job Desk</h1>
        </div>
        <div className="admin-brand-calm">
          <h1>Job Desk</h1>
        </div>

        {/* Desktop Navigation */}
        <nav className="admin-desktop-nav" aria-label="Main Navigation">
          {NAV_ITEMS.map((item) => {
            const isActive =
              activeTab === item.key ||
              (item.key === "outreach" && (activeTab === "pipeline" || activeTab === "messages"));

            return (
              <button
                key={item.key}
                type="button"
                className={`admin-nav-item admin-tab-btn admin-nav-${item.key}${isActive ? " active" : ""}`}
                onClick={() => setActiveTab(item.key as TabKey)}
                aria-current={isActive ? "page" : undefined}
              >
                <span>{item.label}</span>
                {item.key === "outreach" && unreadCount > 0 && (
                  <span className="badge-unread-dot" aria-label={`${unreadCount} unread replies`} />
                )}
              </button>
            );
          })}
          <button
            type="button"
            className={`admin-nav-item admin-tab-btn admin-nav-answers${activeTab === "answers" ? " active" : ""}`}
            onClick={() => setActiveTab("answers")}
            aria-current={activeTab === "answers" ? "page" : undefined}
          >
            <span>Answers</span>
          </button>
          {/* Legacy tab aliases for tabs outside NAV_ITEMS */}
          <button
            type="button"
            className="admin-tab-btn"
            style={{ width: "1px", height: "1px", opacity: 0, padding: 0, margin: 0, border: 0 }}
            onClick={() => setActiveTab("pipeline")}
          >
            Pipeline
          </button>
          <button
            type="button"
            className="admin-tab-btn"
            style={{ width: "1px", height: "1px", opacity: 0, padding: 0, margin: 0, border: 0 }}
            onClick={() => setActiveTab("messages")}
          >
            Messages
          </button>
          <button
            type="button"
            className="admin-tab-btn"
            style={{ width: "1px", height: "1px", opacity: 0, padding: 0, margin: 0, border: 0 }}
            onClick={() => setActiveTab("visits")}
          >
            Visits
          </button>
        </nav>
      </div>

      <div className="admin-calm-head-actions">
        <Link className="admin-view-site-calm" href="/" target="_blank" rel="noopener noreferrer">
          Site ↗
        </Link>
        <ThemeToggle />
        <button
          className="admin-logout-calm-btn"
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          aria-label="Sign out of Job Desk"
        >
          {isLoggingOut ? "Signing out..." : "Sign out"}
        </button>
      </div>
    </header>
  );
}

export function MobileNav({
  activeTab,
  setActiveTab,
  unreadCount = 0,
}: {
  activeTab: TabKey;
  setActiveTab: (tab: TabKey) => void;
  unreadCount?: number;
}) {
  return (
    <nav className="admin-mobile-bottom-bar" aria-label="Mobile Navigation">
      {NAV_ITEMS.map((item) => {
        const isActive =
          activeTab === item.key ||
          (item.key === "outreach" && (activeTab === "pipeline" || activeTab === "messages"));

        return (
          <button
            key={item.key}
            type="button"
            className={`admin-mobile-nav-btn${isActive ? " active" : ""}`}
            onClick={() => setActiveTab(item.key as TabKey)}
            aria-current={isActive ? "page" : undefined}
          >
            <div className="admin-mobile-icon-wrap">
              <Icon name={item.icon} size={20} />
              {item.key === "outreach" && unreadCount > 0 && <span className="badge-unread-dot" />}
            </div>
            <span className="admin-mobile-label">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
