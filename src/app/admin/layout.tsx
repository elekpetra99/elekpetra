import type { Metadata } from "next";
import "./admin.css";

// The editor is nobody's business but Petra's: no index, no follow, no cache.
// The lock itself is the session cookie checked in middleware.
export const metadata: Metadata = {
  title: "Tartalomkezelő",
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
