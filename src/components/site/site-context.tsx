import { createContext, useContext, type ReactNode } from "react";
import type { SiteData } from "@/lib/content/types";
import { fallbackSiteData } from "@/lib/content/fallback";

const SiteContext = createContext<SiteData | null>(null);

export function SiteProvider({
  value,
  children,
}: {
  value: SiteData | undefined;
  children: ReactNode;
}) {
  return (
    <SiteContext.Provider value={value ?? fallbackSiteData()}>{children}</SiteContext.Provider>
  );
}

export function useSite(): SiteData {
  return useContext(SiteContext) ?? fallbackSiteData();
}
