import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";

interface AdminHeaderProps {
  handleLogout: () => void;
  isLoggingOut: boolean;
}

export function AdminHeader({ handleLogout, isLoggingOut }: AdminHeaderProps) {
  return (
    <header className="admin-head">
      <div className="admin-brand">
        <h1>Ramakrishna Job Desk</h1>
        <span className="admin-status-badge">Private</span>
      </div>
      <div className="admin-head-actions">
        <Link className="admin-view-site" href="/">
          View site
        </Link>
        <ThemeToggle />
        <button
          className="btn ghost admin-logout-btn"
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
