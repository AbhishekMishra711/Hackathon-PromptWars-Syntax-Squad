import type { Metadata, Viewport } from "next";
import { DM_Sans, Outfit } from "next/font/google";
import "./globals.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans-app",
});

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display-app",
});

export const viewport: Viewport = {
  themeColor: "#F8FAFC",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL("https://eventwise-ai-xi.vercel.app"),
  title: {
    default: "Eventwise | Plan, check and finalize your event",
    template: "%s | Eventwise",
  },
  description:
    "Plan, check and finalize your event with a practical schedule, sourced vendor options, verified budget table, and print-ready exports.",
  applicationName: "Eventwise",
  openGraph: {
    type: "website",
    title: "Eventwise | Plan, check and finalize your event",
    description:
      "Build a practical event schedule, verified budget split, and checklist with real local vendor search and automated review.",
    siteName: "Eventwise",
  },
  twitter: {
    card: "summary_large_image",
    title: "Eventwise | Plan, check and finalize your event",
    description:
      "Build a practical event schedule, verified budget split, and checklist with real local vendor search and automated review.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${dmSans.variable} ${outfit.variable}`}>
      <body className="min-h-screen bg-[#F8FAFC] font-sans text-[#16233B] antialiased">
        {children}
      </body>
    </html>
  );
}
