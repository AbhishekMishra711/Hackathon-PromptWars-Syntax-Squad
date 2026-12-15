import Link from "next/link";
import { MarkIntroSeen } from "@/components/MarkIntroSeen";

export const metadata = {
  title: "About Us",
  description: "How Eventwise helps organizers plan, verify, and finalize events.",
};

export default function AboutPage() {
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
        <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-7">
          <div>
            <span className="inline-block rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-[#1E4EEB]">
              About Eventwise
            </span>
            <h1 className="mt-2 text-2xl font-bold text-[#16233B]">
              Built to catch planning mistakes before event day.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Eventwise turns your event details into a checked plan using three
              focused agents: <strong>Planner</strong> breaks down what you
              need, <strong>Builder</strong> searches local vendors and creates
              your timeline, budget, and checklist, and <strong>Reviewer</strong>{" "}
              verifies the math in code to catch issues before you finalize.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-semibold text-[#1E4EEB]">
                Code-Verified Math
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Budget totals and schedule overlaps are validated in Python code,
                not guessed by language models.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-semibold text-amber-700">
                Real Vendor Grounding
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Bring your own in-house or quoted vendors, or review sourced local
                search links alongside editable city estimates.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-semibold text-emerald-700">
                Print-Ready Export
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Export your finalized brief, timeline, budget table, checklist, and
                vendor list directly to Word (.docx) or PDF.
              </p>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-5">
            <h2 className="text-sm font-semibold text-[#16233B]">
              Team &amp; Contributions (PromptWars x Syntax Squad)
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200/80 bg-[#FAFBFE] p-4">
                <div className="text-sm font-semibold text-[#16233B]">
                  Abhishek Mishra
                </div>
                <div className="text-xs font-medium text-[#1E4EEB]">
                  Lead Developer &amp; System Architect
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Multi-agent orchestration (Planner, Builder, Reviewer),
                  grounded vendor search pipeline, frontend/UX design,
                  deterministic validation, and production deployment.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-[#FAFBFE] p-4">
                <div className="text-sm font-semibold text-[#16233B]">
                  Nitish P
                </div>
                <div className="text-xs font-medium text-emerald-700">
                  Product QA, UX Testing &amp; Documentation
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  End-to-end usability testing, UI/UX workflow refinement,
                  verification scenarios, demo walkthrough, and project
                  documentation.
                </p>
              </div>
            </div>
          </div>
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
