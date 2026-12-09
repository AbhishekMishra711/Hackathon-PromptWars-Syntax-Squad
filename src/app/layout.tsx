import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "The Agent Trio — AI Event Planner | PromptWars",
  description:
    "Three collaborating AI agents (Mastermind, Workhorse, Devil's Advocate) craft, audit, and refine your event schedule, budget split, and checklist.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen antialiased selection:bg-indigo-500/30 selection:text-indigo-200">
        {children}
      </body>
    </html>
  );
}
