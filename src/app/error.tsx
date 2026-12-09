"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-6 text-center text-[#0F1E3D]">
      <div className="max-w-md rounded-xl border border-slate-200 bg-white p-8">
        <h1 className="text-xl font-semibold text-[#0F1E3D]">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {error.message || "An unexpected error occurred while loading Eventwise."}
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 rounded-lg bg-[#1E4EEB] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#173DC2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/40"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
