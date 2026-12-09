"use client";

import { useState } from "react";
import { isSafeHttpUrl } from "@/lib/format";
import type {
  CurrencyCode,
  VendorCategoryResult,
  VendorSuggestion,
} from "@/types/planner";

interface VendorReviewPanelProps {
  results: VendorCategoryResult[];
  location: string;
  currency: CurrencyCode;
  onConfirmAll: (finalVendors: VendorCategoryResult[]) => void;
  onBackToIntake: () => void;
  isBusy: boolean;
}

export function VendorReviewPanel({
  results,
  location,
  currency,
  onConfirmAll,
  onBackToIntake,
  isBusy,
}: VendorReviewPanelProps) {
  // Track which categories the user has explicitly confirmed
  const [confirmedMap, setConfirmedMap] = useState<
    Record<string, VendorCategoryResult>
  >(() => {
    const init: Record<string, VendorCategoryResult> = {};
    for (const r of results) {
      if (r.mode === "user-vendor") {
        init[r.itemId] = r;
      }
    }
    return init;
  });

  const [customDrafts, setCustomDrafts] = useState<
    Record<string, { name: string; price: string }>
  >({});

  const allConfirmed = results.every((r) => Boolean(confirmedMap[r.itemId]));

  const selectSuggestionAndMaybeProceed = (
    cat: VendorCategoryResult,
    chosen: VendorSuggestion
  ) => {
    const updated: VendorCategoryResult = {
      ...cat,
      mode: "web-search",
      suggestions: [chosen],
    };
    const nextMap = { ...confirmedMap, [cat.itemId]: updated };
    setConfirmedMap(nextMap);

    // If every category is now confirmed, proceed straight to building the plan
    if (results.every((r) => Boolean(nextMap[r.itemId]))) {
      onConfirmAll(results.map((r) => nextMap[r.itemId]));
    }
  };

  const submitCustomAndMaybeProceed = (cat: VendorCategoryResult) => {
    const draft = customDrafts[cat.itemId] || { name: "", price: "" };
    const cleanName = draft.name.trim();
    if (!cleanName) return;

    const priceNum = Number(draft.price) || 0;
    const symbol = currency === "INR" ? "₹" : "$";
    const updated: VendorCategoryResult = {
      itemId: cat.itemId,
      itemName: cat.itemName,
      category: cat.category,
      mode: "user-vendor",
      estimatedAverage: priceNum > 0 ? priceNum : cat.estimatedAverage,
      suggestions: [
        {
          vendorName: cleanName,
          sourceUrl: "",
          sourceTitle: "Specified by organizer",
          priceRange:
            priceNum > 0
              ? `${symbol}${priceNum.toLocaleString("en-IN")} (your entry)`
              : "price not found, please confirm with the vendor",
          isEstimate: priceNum <= 0,
          isUserProvided: true,
        },
      ],
    };

    const nextMap = { ...confirmedMap, [cat.itemId]: updated };
    setConfirmedMap(nextMap);

    if (results.every((r) => Boolean(nextMap[r.itemId]))) {
      onConfirmAll(results.map((r) => nextMap[r.itemId]));
    }
  };

  const proceedWithRemainingDefaults = () => {
    const finalized = results.map((cat) => confirmedMap[cat.itemId] ?? cat);
    onConfirmAll(finalized);
  };

  return (
    <div className="mx-auto w-full max-w-3xl animate-fade-slide rounded-2xl border border-slate-200 bg-white p-6">
      <div className="border-b border-slate-100 pb-4">
        <h2 className="text-lg font-semibold text-[#0F1E3D]">
          Search results near {location}
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Review what the search found. Click Continue under the option you want
          to use, or enter your own vendor below.
        </p>
      </div>

      <div className="mt-4 max-h-[56vh] space-y-5 overflow-y-auto pr-1">
        {results.map((cat) => {
          const confirmed = confirmedMap[cat.itemId];
          const draft = customDrafts[cat.itemId] || { name: "", price: "" };

          return (
            <div
              key={cat.itemId}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-semibold text-[#0F1E3D]">
                    {cat.itemName}
                  </span>
                  <span className="ml-2 text-xs text-slate-500">
                    ({cat.category})
                  </span>
                </div>
                {confirmed ? (
                  <span className="rounded-md bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                    Selected: {confirmed.suggestions[0]?.vendorName || "Confirmed"}
                  </span>
                ) : (
                  <span className="rounded-md bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-[#1E4EEB]">
                    Choose an option
                  </span>
                )}
              </div>

              {cat.mode === "user-vendor" && confirmed ? (
                <div className="mt-2.5 rounded-lg border border-emerald-200 bg-white p-3 text-xs text-[#0F1E3D]">
                  Using your vendor:{" "}
                  <span className="font-semibold">
                    {confirmed.suggestions[0]?.vendorName}
                  </span>{" "}
                  ·{" "}
                  <span className="font-mono">
                    {confirmed.suggestions[0]?.priceRange}
                  </span>
                </div>
              ) : (
                <>
                  {cat.suggestions.length === 0 ? (
                    <p className="mt-2.5 rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-600">
                      {cat.searchNote ||
                        "No listings found in search results. Enter your own vendor below or continue with the estimated baseline."}
                    </p>
                  ) : (
                    <div className="mt-3 space-y-2.5">
                      {cat.suggestions.map((s, idx) => {
                        const isChosen =
                          confirmed?.suggestions[0]?.vendorName === s.vendorName &&
                          confirmed?.suggestions[0]?.sourceUrl === s.sourceUrl;
                        return (
                          <div
                            key={idx}
                            className={`rounded-xl border p-3.5 text-xs transition ${
                              isChosen
                                ? "border-[#1E4EEB] bg-blue-50/40"
                                : "border-slate-200 bg-white"
                            }`}
                          >
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <span className="text-sm font-semibold text-[#0F1E3D]">
                                {s.vendorName}
                              </span>
                              <span className="font-mono text-xs text-[#0F1E3D]">
                                {s.priceRange}
                                {s.isEstimate && (
                                  <span className="ml-1.5 rounded bg-amber-50 px-1.5 py-0.5 font-sans text-[10px] font-medium text-amber-800">
                                    estimate
                                  </span>
                                )}
                              </span>
                            </div>

                            {s.sourceUrl && isSafeHttpUrl(s.sourceUrl) && (
                              <a
                                href={s.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-1 inline-block break-all text-[11px] text-[#1E4EEB] hover:underline"
                              >
                                {s.sourceTitle || s.sourceUrl}
                              </a>
                            )}

                            <div className="mt-2.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  selectSuggestionAndMaybeProceed(cat, s)
                                }
                                className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/30 ${
                                  isChosen
                                    ? "bg-emerald-600 text-white"
                                    : "bg-[#1E4EEB] text-white hover:bg-[#173DC2]"
                                }`}
                              >
                                {isChosen ? "Selected — Continue" : "Continue"}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Custom Vendor Override */}
                  <div className="mt-3 rounded-lg border border-dashed border-slate-300 bg-white p-3">
                    <div className="text-[11px] font-medium text-slate-600">
                      Or specify your own vendor / option for {cat.itemName}
                    </div>
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_140px_auto]">
                      <input
                        type="text"
                        aria-label={`Custom vendor name for ${cat.itemName}`}
                        value={draft.name}
                        onChange={(e) =>
                          setCustomDrafts((p) => ({
                            ...p,
                            [cat.itemId]: { ...draft, name: e.target.value },
                          }))
                        }
                        placeholder="Vendor or option name"
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-[#0F1E3D] focus:border-[#1E4EEB] focus:outline-none"
                      />
                      <input
                        type="number"
                        min={0}
                        aria-label={`Custom vendor price for ${cat.itemName}`}
                        value={draft.price}
                        onChange={(e) =>
                          setCustomDrafts((p) => ({
                            ...p,
                            [cat.itemId]: { ...draft, price: e.target.value },
                          }))
                        }
                        placeholder={`Price (${currency})`}
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs text-[#0F1E3D] focus:border-[#1E4EEB] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={isBusy || !draft.name.trim()}
                        onClick={() => submitCustomAndMaybeProceed(cat)}
                        className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-[#0F1E3D] transition hover:border-[#1E4EEB] hover:bg-blue-50 hover:text-[#1E4EEB] disabled:opacity-40"
                      >
                        Continue with this
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <button
          type="button"
          disabled={isBusy}
          onClick={onBackToIntake}
          className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
        >
          Back
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={proceedWithRemainingDefaults}
          className="rounded-lg bg-[#1E4EEB] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#173DC2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/40 disabled:opacity-60"
        >
          {allConfirmed
            ? "Build Plan Now"
            : "Continue with Current Selections"}
        </button>
      </div>
    </div>
  );
}
