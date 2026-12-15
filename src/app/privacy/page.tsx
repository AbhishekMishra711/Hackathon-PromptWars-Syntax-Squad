import Link from "next/link";
import { MarkIntroSeen } from "@/components/MarkIntroSeen";

export const metadata = {
  title: "Privacy Policy",
  description: "How Eventwise handles your event brief and search requests.",
};

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#16233B]">
      <MarkIntroSeen />
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <Link href="/" className="flex items-center gap-3">
            <img
              src="/eventwise-logo.svg"
              alt="Eventwise logo"
              className="h-10 w-10 rounded-xl"
            />
            <span className="text-xl font-bold tracking-tight">Eventwise</span>
          </Link>
          <Link
            href="/"
            className="rounded-xl bg-[#1E4EEB] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#173DC2]"
          >
            Back to App
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-10">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-7 text-sm leading-relaxed text-slate-600">
          <h1 className="text-2xl font-bold text-[#0F1E3D]">Privacy Policy</h1>
          <p>
            Eventwise is designed to keep your planning data lightweight and
            private.
          </p>
          <ul className="list-disc space-y-2 pl-5 text-xs sm:text-sm">
            <li>
              <strong>No Account or Database Storage:</strong> Your event brief,
              custom vendor quotes, and generated plans stay in your active
              browser session and are not stored in a permanent database.
            </li>
            <li>
              <strong>Server-Side API Keys:</strong> All model and search API keys
              stay strictly on the server in environment variables and are never
              exposed to your browser.
            </li>
            <li>
              <strong>Exports:</strong> Word (.docx) and PDF files are generated
              directly in your browser when you click Export.
            </li>
          </ul>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs text-slate-500">
          <span className="font-semibold text-[#0F1E3D]">Eventwise</span>
          <div className="flex gap-4">
            <Link href="/about" className="hover:text-[#1E4EEB]">
              About
            </Link>
            <Link href="/terms" className="hover:text-[#1E4EEB]">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-[#1E4EEB]">
              Privacy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
