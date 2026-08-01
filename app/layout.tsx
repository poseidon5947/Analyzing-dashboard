import type { Metadata } from "next";
import { AppNav } from "@/components/nav";
import { KeyboardShortcuts } from "@/components/keyboard-shortcuts";
import { ThemeScript } from "@/components/theme-toggle";
import "./globals.css";

export const metadata: Metadata = {
  title: "Freelancer Career Analyzer",
  description: "Internal analytics for freelance proposal funnels, clients, contracts, and earnings."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeScript />
        <AppNav />
        <main className="mx-auto max-w-[1500px] px-4 py-5">{children}</main>
        <KeyboardShortcuts />
      </body>
    </html>
  );
}
