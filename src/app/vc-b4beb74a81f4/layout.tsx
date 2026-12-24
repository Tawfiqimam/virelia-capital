import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Virelia Capital",
  robots: { index: false, follow: false, nocache: true },
};

export default function HiddenPanelLayout({ children }: { children: ReactNode }) {
  return children;
}
