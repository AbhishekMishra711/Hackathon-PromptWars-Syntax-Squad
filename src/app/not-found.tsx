import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-6 text-center text-[#0F1E3D]">
      <div className="max-w-md rounded-xl border border-slate-200 bg-white p-8">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#1E4EEB]">
          <img
            src="/eventwise-logo.svg"
            alt="Eventwise"
            className="h-12 w-12 rounded-xl"
          />
        </div>
        <p className="font-mono text-xs font-medium text-[#1E4EEB]">404</p>
        <h1 className="mt-1 text-xl font-semibold text-[#0F1E3D]">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          The page you are looking for does not exist or may have moved.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-lg bg-[#1E4EEB] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#173DC2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/40"
        >
          Back to Eventwise
        </Link>
      </div>
    </div>
  );
}
