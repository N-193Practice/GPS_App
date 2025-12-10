"use client";

import { createContext, useContext, useState, ReactNode } from "react";

type DashboardContextType = {
  selectedView: "today" | "week";
  setSelectedView: (view: "today" | "week") => void;
};

const DashboardContext = createContext<DashboardContextType | undefined>(undefined);

export function DashboardProvider({ children }: { children: ReactNode }) {
  const [selectedView, setSelectedView] = useState<"today" | "week">("today");

  return (
    <DashboardContext.Provider value={{ selectedView, setSelectedView }}>
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard() {
  const context = useContext(DashboardContext);
  if (context === undefined) {
    throw new Error("useDashboard must be used within a DashboardProvider");
  }
  return context;
}

