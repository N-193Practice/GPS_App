"use client";

import { usePathname } from "next/navigation";
import Sidebar from "./Sidebar";
import { useDashboard } from "../contexts/DashboardContext";

export default function SidebarWrapper() {
  const pathname = usePathname();
  const { selectedView, setSelectedView } = useDashboard();

  // ダッシュボードページの場合のみ表示オプションを有効化
  const isDashboard = pathname === "/";

  return (
    <Sidebar
      showViewOptions={isDashboard}
      selectedView={selectedView}
      onViewChange={setSelectedView}
    />
  );
}

