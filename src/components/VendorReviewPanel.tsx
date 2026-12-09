"use client";

import { useState } from "react";
import { formatMoney, isSafeHttpUrl } from "@/lib/format";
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

const CATEGORY_STRIPES = [
  {
    border: "border-l-amber-500",
    bg: "bg-amber-50/35",
    pill: "bg-amber-100/80 text-amber-900",
  },
  {
    border: "border-l-[#1E4EEB]",
    bg: "bg-blue-50/35",
    pill: "bg-blue-100/80 text-[#1E4EEB]",
  },
  {
    border: "border-l-teal-600",
    bg: "bg-teal-50/35",
    pill: "bg-teal-100/80 text-teal-800",
  },
  {
    border: "border-l-indigo-500",
    bg: "bg-indigo-50/35",
    pill: "bg-indigo-100/80 text-indigo-800",
  },
  {
    border: "border-l-emerald-600",
    bg: "bg-emerald-50/35",
    pill: "bg-emerald-100/80 text-emerald-800",
  },
];

export function VendorReviewPanel({
  results,
  location,
  currency,
  onConfirmAll,
  onBackToIntake,
  isBusy,
}: VendorReviewPanelProps) {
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

  const [estimateOverrides, setEstimateOverrides] = useState<
    Record<string, number>
  >(() => {
    const map: Record<string, number> = {};
    for (const r of results) {
      if (r.estimatedAverage !== undefined) {
        map[r.itemId] = r.estimatedAverage;
      }
    }
    return map;
  });

  const [customDrafts, setCustomDrafts] = useState<
    Record<string, { name: string; price: string }>
  >({});

  const allConfirmed = results.every((r) => Boolean(confirmedMap[r.itemId]));

  const withEstimateOverride = (cat: VendorCategoryResult): VendorCategoryResult => {
    const est = estimateOverrides[cat.itemId];
    return est !== undefined ? { ...cat, estimatedAverage: est } : cat;
  };

  const selectSuggestionAndMaybeProceed = (
    cat: VendorCategoryResult,
    chosen: VendorSuggestion
  ) => {
    const updated: VendorCategoryResult = {
      ...withEstimateOverride(cat),
      mode: "web-search",
      suggestions: [chosen],
    };
    const nextMap = { ...confirmedMap, [cat.itemId]: updated };
    setConfirmedMap(nextMap);

    if (results.every((r) => Boolean(nextMap[r.itemId]))) {
      onConfirmAll(results.map((r) => nextMap[r.itemId]));
    }
  };

  const confirmEstimateAndMaybeProceed = (cat: VendorCategoryResult) => {
    const updated = withEstimateOverride(cat);
    const nextMap = { ...confirmedMap, [cat.itemId]: updated };
    setConfirmedMap(nextMap);

    if (results.every((r) => Boolean(nextMap[r.itemId]))) {
      onConfirmAll(results.map((r) => nextMap[r.itemId]));
    }
  };

  const submitCustomAndMaybeProceed = (cat: VendorCategoryResult) => {
    const draft = customDrafts[cat.itemId] || { name: "", price: "" };
    const cleanName = draft.name.trim();
    if (!cleanName) return;

    const priceNum = Number(draft.price) || 0;
    const updated: VendorCategoryResult = {
      itemId: cat.itemId,
      itemName: cat.itemName,
      category: cat.category,
      mode: "user-vendor",
      estimatedAverage: priceNum > 0 ? priceNum : estimateOverrides[cat.itemId],
      suggestions: [
        {
          vendorName: cleanName,
          sourceUrl: "",
          sourceTitle: "Specified by organizer",
          priceRange:
            priceNum > 0
              ? `${formatMoney(priceNum, currency)} (your entry)`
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
    const finalized = results.map(
      (cat) => confirmedMap[cat.itemId] ?? withEstimateOverride(cat)
    );
    onConfirmAll(finalized);
  };

  return (
    <div className="mx-auto w-full max-w-3xl animate-fade-slide rounded-2xl border border-slate-200 bg-white p-6">
      <div className="border-b border-slate-100 pb-4">
        <h2 className="text-lg font-semibold text-[#0F1E3D]">
          Vendor options near {location}
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Review the options found below. Click Continue under the one you want,
          adjust an estimate, or enter your own vendor.
        </p>
      </div>

      <div className="mt-4 max-h-[56vh] space-y-4 overflow-y-auto pr-1">
        {results.map((cat, catIdx) => {
          const confirmed = confirmedMap[cat.itemId];
          const draft = customDrafts[cat.itemId] || { name: "", price: "" };
          const stripe = CATEGORY_STRIPES[catIdx % CATEGORY_STRIPES.length];
          const estVal = estimateOverrides[cat.itemId];

          return (
            <div
              key={cat.itemId}
              className={`rounded-xl border border-slate-200 border-l-4 ${stripe.border} ${stripe.bg} p-4`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-[#0F1E3D]">
                    {cat.itemName}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${stripe.pill}`}
                  >
                    {cat.category}
                  </span>
                </div>

                {confirmed ? (
                  <span className="rounded-md bg-emerald-100/80 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                    Selected:{" "}
                    {confirmed.suggestions[0]?.vendorName || "Estimated baseline"}
                  </span>
                ) : (
                  <span className="rounded-md bg-white px-2.5 py-0.5 text-xs font-medium text-slate-600 border border-slate-200">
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
                    <div className="mt-2.5 rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-600">
                      <p>{cat.searchNote}</p>
                      {estVal !== undefined && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          <label className="text-[11px] font-medium text-slate-600">
                            Editable estimate ({currency}):
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={estVal}
                            onChange={(e) =>
                              setEstimateOverrides((p) => ({
                                ...p,
                                [cat.itemId]: Math.max(0, Number(e.target.value)),
                              }))
                            }
                            className="w-28 rounded-lg border border-slate-300 px-2 py-1 font-mono text-xs text-[#0F1E3D] focus:border-[#1E4EEB] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => confirmEstimateAndMaybeProceed(cat)}
                            className="rounded-lg bg-[#1E4EEB] px-3 py-1 text-xs font-medium text-white hover:bg-[#173DC2]"
                          >
                            Continue
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mt-3 space-y-2.5">
                      {cat.suggestions.map((s, idx) => {
                        const isChosen =
                          confirmed?.suggestions[0]?.vendorName ===
                            s.vendorName &&
                          confirmed?.suggestions[0]?.sourceUrl === s.sourceUrl;
                        return (
                          <div
                            key={idx}
                            className={`rounded-xl border p-3.5 text-xs transition ${
                              isChosen
                                ? "border-[#1E4EEB] bg-white"
                                : "border-slate-200 bg-white hover:border-slate-300"
                            }`}
                          >
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <span className="text-sm font-semibold text-[#0F1E3D]">
                                {s.vendorName}
                              </span>
                              <span className="font-mono text-xs font-medium text-[#0F1E3D]">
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

                            <div className="mt-2.5 flex flex-wrap items-center gap-2">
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
