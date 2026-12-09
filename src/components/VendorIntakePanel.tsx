"use client";

import type { CurrencyCode, VendorIntakeItem } from "@/types/planner";

interface VendorIntakePanelProps {
  items: VendorIntakeItem[];
  location: string;
  currency: CurrencyCode;
  onUpdateItem: (id: string, patch: Partial<VendorIntakeItem>) => void;
  onConfirm: () => void;
  onBackToBrief: () => void;
  isBusy: boolean;
  errorMsg: string | null;
}

export function VendorIntakePanel({
  items,
  location,
  currency,
  onUpdateItem,
  onConfirm,
  onBackToBrief,
  isBusy,
  errorMsg,
}: VendorIntakePanelProps) {
  return (
    <div className="mx-auto w-full max-w-2xl animate-fade-slide rounded-2xl border border-slate-200 bg-white p-6">
      <div className="border-b border-slate-100 pb-4">
        <h2 className="text-lg font-semibold text-[#0F1E3D]">
          Confirm your vendors
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Step 2 of 3 · Add any vendor you already have, or let Eventwise search
          near <span className="font-medium text-[#0F1E3D]">{location}</span>.
        </p>
      </div>

      <div className="mt-4 max-h-[52vh] space-y-2.5 overflow-y-auto pr-1">
        {items.map((item) => (
          <div
            key={item.id}
            className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs transition hover:border-slate-300"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-sm font-medium text-[#0F1E3D]">
                  {item.itemName}
                </span>
                <span className="ml-2 rounded-md bg-white px-2 py-0.5 text-[11px] text-slate-500 border border-slate-200">
                  {item.category}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-slate-700">
                  <input
                    type="radio"
                    name={`vendor-choice-${item.id}`}
                    checked={!item.hasOwnVendor}
                    onChange={() =>
                      onUpdateItem(item.id, { hasOwnVendor: false })
                    }
                    className="accent-[#1E4EEB]"
                  />
                  <span>Search near {location}</span>
                </label>

                <label className="inline-flex cursor-pointer items-center gap-1.5 text-emerald-700">
                  <input
                    type="radio"
                    name={`vendor-choice-${item.id}`}
                    checked={item.hasOwnVendor}
                    onChange={() =>
                      onUpdateItem(item.id, { hasOwnVendor: true })
                    }
                    className="accent-emerald-600"
                  />
                  <span>Own vendor</span>
                </label>
              </div>
            </div>

            {item.hasOwnVendor && (
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_160px]">
                <input
                  type="text"
                  value={item.ownVendorName}
                  onChange={(e) =>
                    onUpdateItem(item.id, { ownVendorName: e.target.value })
                  }
                  placeholder="Vendor name"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0F1E3D] focus:border-[#1E4EEB] focus:outline-none focus:ring-2 focus:ring-[#1E4EEB]/20"
                />
                <input
                  type="number"
                  min={0}
                  value={item.ownVendorPrice}
                  onChange={(e) =>
                    onUpdateItem(item.id, {
                      ownVendorPrice:
                        e.target.value === "" ? "" : Number(e.target.value),
                    })
                  }
                  placeholder={`Price (${currency})`}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-[#0F1E3D] focus:border-[#1E4EEB] focus:outline-none focus:ring-2 focus:ring-[#1E4EEB]/20"
                />
              </div>
            )}
          </div>
        ))}
      </div>

      {errorMsg && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <button
          type="button"
          disabled={isBusy}
          onClick={onBackToBrief}
          className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/30 disabled:opacity-50"
        >
          Back to Brief
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={onConfirm}
          className="rounded-lg bg-[#1E4EEB] px-6 py-2.5 text-sm font-medium text-white transition hover:bg-[#173DC2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/40 disabled:opacity-60"
        >
          {isBusy ? "Searching vendors..." : "Search & Review Vendors"}
        </button>
      </div>
    </div>
  );
}
