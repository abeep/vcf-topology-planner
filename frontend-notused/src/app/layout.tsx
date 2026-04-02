import type { Metadata } from "next";
import type { ReactNode } from "react";
import { WorkspaceProvider } from "./components/WorkspaceProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "VCF Topology Planner",
  description: "Template-driven VCF topology planning and DR modeling.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <WorkspaceProvider>{children}</WorkspaceProvider>
      </body>
    </html>
  );
}
