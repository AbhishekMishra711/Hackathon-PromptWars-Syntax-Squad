"use client";

import { useEffect, useState } from "react";
import { NumericInput } from "@/components/NumericInput";
import { ThinkingCard } from "@/components/ThinkingCard";
import type { CurrencyCode, VendorIntakeItem } from "@/types/planner";

interface VendorIntakePanelProps {
  items: VendorIntakeItem[];
  location: string;
  currency: CurrencyCode;
  prefetchStatus: "idle" | "loading" | "ready";
  onUpdateItem: (id: string, patch: Partial<VendorIntakeItem>) => void;
  onAddItem?: (itemName: string, category: string) => void;
  onRemoveItem?: (id: string) => void;
  onConfirm: () => void;
  onBackToBrief: () => void;
  isBusy: boolean;
  errorMsg: string | null;
}

const SERVICE_CATEGORIES = [
  "Food & Beverage",
  "AV & Tech",
  "Decor & Stage",
  "Media & Photo",
  "Venue & Furniture",
  "Entertainment",
  "Logistics & Staff",
];

const ACCENT_DOTS = [
  "bg-[#1E4EEB]",
  "bg-amber-500",
  "bg-teal-600",
  "bg-indigo-500",
  "bg-emerald-600",
];

export function VendorIntakePanel({
  items,
  location,
  currency,
  prefetchStatus,
  onUpdateItem,
  onAddItem,
  onRemoveItem,
  onConfirm,
  onBackToBrief,
  isBusy,
  errorMsg,
}: VendorIntakePanelProps) {
  const [busyStartedAt, setBusyStartedAt] = useState<number | null>(null);
  const [newServiceName, setNewServiceName] = useState("");
  const [newServiceCategory, setNewServiceCategory] =
    useState("Logistics & Staff");
  const [customCategoryName, setCustomCategoryName] = useState("");

  useEffect(() => {
    if (isBusy) {
      setBusyStartedAt(Date.now());
    } else {
      setBusyStartedAt(null);
    }
  }, [isBusy]);

  return (
    <div className="mx-auto flex max-h-full w-full max-w-2xl animate-fade-slide flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5">
      <div className="flex shrink-0 flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-lg font-semibold text-[#16233B]">
            Vendors &amp; Services
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Add your own vendor for anything you booked, or let Eventwise search
            near <span className="font-medium text-[#16233B]">{location}</span>.
          </p>
        </div>

        {prefetchStatus === "loading" && (
          <span className="rounded-md bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-[#1E4EEB]">
            Preloading local options...
          </span>
        )}
        {prefetchStatus === "ready" && (
          <span className="rounded-md bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
            Local options ready
          </span>
        )}
      </div>

      <div className="mt-3 min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1">
        {items.map((item, idx) => (
          <div
            key={item.id}
            className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-xs transition hover:bg-white"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-block h-2 w-2 rounded-full ${ACCENT_DOTS[idx % ACCENT_DOTS.length]}`}
                />
                <span className="text-sm font-medium text-[#0F1E3D]">
                  {item.itemName}
                </span>
                <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-600">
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

                {onRemoveItem && item.id.startsWith("custom-") && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onRemoveItem(item.id)}
                    aria-label={`Remove ${item.itemName}`}
                    className="rounded px-1.5 py-0.5 text-[11px] text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                  >
                    Remove
                  </button>
                )}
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
                <NumericInput
                  min={0}
                  value={item.ownVendorPrice}
                  onChangeEmpty={() =>
                    onUpdateItem(item.id, { ownVendorPrice: "" })
                  }
                  onChangeNumber={(next) =>
                    onUpdateItem(item.id, { ownVendorPrice: next })
                  }
                  placeholder={`Price (${currency}, 0 if in-house)`}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-[#0F1E3D] focus:border-[#1E4EEB] focus:outline-none focus:ring-2 focus:ring-[#1E4EEB]/20"
                />
              </div>
            )}
          </div>
        ))}

      {onAddItem && (
        <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/50 p-3">
          <div className="mb-2 text-[11px] font-medium text-slate-600">
            + Add a service if AI missed one
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_150px_auto]">
            <input
              type="text"
              disabled={isBusy}
              value={newServiceName}
              onChange={(e) => setNewServiceName(e.target.value)}
              placeholder="e.g. Live Band, LED Wall, Security Guard"
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0F1E3D] focus:border-[#1E4EEB] focus:outline-none"
            />
            <select
              disabled={isBusy}
              value={newServiceCategory}
              onChange={(e) => setNewServiceCategory(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-[#0F1E3D] focus:border-[#1E4EEB] focus:outline-none"
            >
              {SERVICE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
              <option value="__other__">Other (specify)</option>
            </select>
            <button
              type="button"
              disabled={
                isBusy ||
                !newServiceName.trim() ||
                (newServiceCategory === "__other__" && !customCategoryName.trim())
              }
              onClick={() => {
                const clean = newServiceName.trim();
                const resolvedCategory =
                  newServiceCategory === "__other__"
                    ? customCategoryName.trim() || "Custom Service"
                    : newServiceCategory;
                if (!clean) return;
                onAddItem(clean, resolvedCategory);
                setNewServiceName("");
                setCustomCategoryName("");
              }}
              className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-[#1E4EEB] transition hover:bg-blue-100 disabled:opacity-40"
            >
              + Add
            </button>
          </div>
          {newServiceCategory === "__other__" && (
            <input
              type="text"
              disabled={isBusy}
              value={customCategoryName}
              onChange={(e) => setCustomCategoryName(e.target.value)}
              placeholder="Specify category (e.g. Hospitality, Merchandise)"
              className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0F1E3D] focus:border-[#1E4EEB] focus:outline-none"
            />
          )}
        </div>
      )}

      {isBusy && busyStartedAt && (
        <div className="mt-4">
          <ThinkingCard
            title="Search"
            role="Vendors"
            message={`Looking up local options and typical pricing near ${location}...`}
            steps={[
              `Searching local vendors in ${location}`,
              "Estimating realistic city price ranges",
              "Preparing side-by-side options for you",
            ]}
            startedAt={busyStartedAt}
          />
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
        >
          {errorMsg}
        </div>
      )}
      </div>

      <div className="mt-3.5 flex shrink-0 items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <button
          type="button"
          disabled={isBusy}
          onClick={onBackToBrief}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/30 disabled:opacity-50"
        >
          Back
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={onConfirm}
          className="rounded-xl bg-[#1E4EEB] px-6 py-2.5 text-sm font-medium text-white transition hover:bg-[#173DC2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/40 disabled:opacity-60"
        >
          {isBusy ? "Finding vendors..." : "Find Vendors"}
        </button>
      </div>
    </div>
  );
}
