"use client";

import { createContext, useContext, type ComponentProps, type ReactNode } from "react";
import Link from "next/link";
import type { StorefrontNavigationItem } from "@/lib/storefrontNavigation";

const DepartmentContext = createContext<StorefrontNavigationItem[]>([]);
const CloseContext = createContext<(() => void) | undefined>(undefined);

export function useDepartments() {
  return useContext(DepartmentContext);
}

export function CloseOnNavigation({ close, children }: { close: () => void; children: ReactNode }) {
  return <CloseContext.Provider value={close}>{children}</CloseContext.Provider>;
}

export function MenuLink(props: ComponentProps<typeof Link>) {
  const close = useContext(CloseContext);
  return <Link {...props} onNavigate={close} />;
}

export function DepartmentProvider({ categories, children }: { categories: StorefrontNavigationItem[]; children: ReactNode }) {
  return <DepartmentContext.Provider value={categories}>{children}</DepartmentContext.Provider>;
}
