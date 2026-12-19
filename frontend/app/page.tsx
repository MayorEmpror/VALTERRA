import Dashboard from "@/components/Dashboard";
import dashboard from "@/data/dashboard.json";
import type { DashboardPayload } from "@/lib/types";

export default function HomePage() {
  // The generated JSON is the single source of truth; cast it to the shared
  // type so the client components get a stable, explicit shape.
  return <Dashboard payload={dashboard as DashboardPayload} />;
}