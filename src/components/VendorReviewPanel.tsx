"use client";

import { useEffect, useState } from "react";
import { NumericInput } from "@/components/NumericInput";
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
  onAddExtraService?: (params: {
    itemName: string;
    category: string;
    hasOwnVendor: boolean;
    ownVendorName: string;
    ownVendorPrice: number | "";
  }) => Promise<void>;
  onBackToIntake: () => void;
  isBusy: boolean;
}

const CATEGORY_THEMES = [
  {
    dot: "bg-amber-500",
    card: "border-slate-200/80 bg-[#FAFBFE]",
    pill: "bg-amber-50 text-amber-800 border border-amber-200/70",
  },
  {
    dot: "bg-[#1E4EEB]",
    card: "border-slate-200/80 bg-[#FAFBFE]",
    pill: "bg-blue-50 text-[#1E4EEB] border border-blue-200/70",
  },
  {
    dot: "bg-teal-600",
    card: "border-slate-200/80 bg-[#FAFBFE]",
    pill: "bg-teal-50 text-teal-800 border border-teal-200/70",
  },
  {
    dot: "bg-indigo-500",
    card: "border-indigo-200/80 bg-indigo-50/35",
    pill: "bg-indigo-100/80 text-indigo-800",
  },
  {
    dot: "bg-emerald-600",
    card: "border-emerald-200/80 bg-emerald-50/35",
    pill: "bg-emerald-100/80 text-emerald-800",
  },
];

function needsEstimateFallback(priceRange: string): boolean {
  return /price not found|confirm with the vendor/i.test(priceRange);
}

export function VendorReviewPanel({
  results,
  location,
  currency,
  onConfirmAll,
  onAddExtraService,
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

  const [showAddExtra, setShowAddExtra] = useState(false);
  const [extraName, setExtraName] = useState("");
  const [extraCategory, setExtraCategory] = useState("Logistics & Staff");
  const [extraCustomCategory, setExtraCustomCategory] = useState("");
  const [extraMode, setExtraMode] = useState<"search" | "own">("search");
  const [extraVendorName, setExtraVendorName] = useState("");
  const [extraVendorPrice, setExtraVendorPrice] = useState("");
  const [addingExtra, setAddingExtra] = useState(false);

  // Sync any newly added service results without resetting prior user picks
  useEffect(() => {
    setConfirmedMap((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const r of results) {
        if (r.mode === "user-vendor" && !next[r.itemId]) {
          next[r.itemId] = r;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    setEstimateOverrides((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const r of results) {
        if (r.estimatedAverage !== undefined && next[r.itemId] === undefined) {
          next[r.itemId] = r.estimatedAverage;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [results]);

  const allConfirmed = results.every((r) => Boolean(confirmedMap[r.itemId]));

  const enrichEstimateResult = (
    cat: VendorCategoryResult,
    chosen?: VendorSuggestion
  ): VendorCategoryResult => {
    const est = estimateOverrides[cat.itemId];
    const estLabel =
      est !== undefined ? `${formatMoney(est, currency)} (estimated avg)` : null;

    if (chosen) {
      const displayPrice =
        needsEstimateFallback(chosen.priceRange) && estLabel
          ? estLabel
          : chosen.priceRange;
      return {
        ...cat,
        estimatedAverage: est,
        mode: "web-search",
        suggestions: [
          {
            ...chosen,
            priceRange: displayPrice,
            isEstimate: chosen.isEstimate || needsEstimateFallback(chosen.priceRange),
          },
        ],
      };
    }

    return {
      ...cat,
      estimatedAverage: est,
      mode: "web-search",
      suggestions:
        estLabel !== null
          ? [
              {
                vendorName: `Estimated ${cat.itemName} (${location})`,
                sourceUrl: "",
                sourceTitle: "City market average estimate (editable)",
                priceRange: estLabel,
                isEstimate: true,
                isUserProvided: false,
              },
            ]
          : [],
    };
  };

  const selectSuggestionAndMaybeProceed = (
    cat: VendorCategoryResult,
    chosen: VendorSuggestion
  ) => {
    const updated = enrichEstimateResult(cat, chosen);
    const nextMap = { ...confirmedMap, [cat.itemId]: updated };
    setConfirmedMap(nextMap);

    if (results.every((r) => Boolean(nextMap[r.itemId]))) {
      onConfirmAll(results.map((r) => nextMap[r.itemId]));
    }
  };

  const confirmEstimateAndMaybeProceed = (cat: VendorCategoryResult) => {
    const updated = enrichEstimateResult(cat);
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
    const est = estimateOverrides[cat.itemId];
    const resolvedPrice =
      priceNum > 0
        ? `${formatMoney(priceNum, currency)} (your entry)`
        : est !== undefined
          ? `${formatMoney(est, currency)} (estimated avg)`
          : "price not found, please confirm with the vendor";

    const updated: VendorCategoryResult = {
      itemId: cat.itemId,
      itemName: cat.itemName,
      category: cat.category,
      mode: "user-vendor",
      estimatedAverage: priceNum > 0 ? priceNum : est,
      suggestions: [
        {
          vendorName: cleanName,
          sourceUrl: "",
          sourceTitle: "Specified by organizer",
          priceRange: resolvedPrice,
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
      (cat) => confirmedMap[cat.itemId] ?? enrichEstimateResult(cat, cat.suggestions[0])
    );
    onConfirmAll(finalized);
  };

  return (
    <div className="mx-auto flex max-h-full w-full max-w-3xl animate-fade-slide flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5">
      <div className="shrink-0 border-b border-slate-100 pb-3">
        <h2 className="text-lg font-semibold text-[#16233B]">
          Vendor options near {location}
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Pick an option below, edit any estimated cost, or add your own vendor.
        </p>
      </div>

      <div className="mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
        {results.map((cat, catIdx) => {
          const confirmed = confirmedMap[cat.itemId];
          const draft = customDrafts[cat.itemId] || { name: "", price: "" };
          const theme = CATEGORY_THEMES[catIdx % CATEGORY_THEMES.length];
          const estVal = estimateOverrides[cat.itemId];

          return (
            <div
              key={cat.itemId}
              className={`rounded-xl border ${theme.card} p-4`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-block h-2.5 w-2.5 rounded-full ${theme.dot}`}
                  />
                  <span className="text-sm font-semibold text-[#0F1E3D]">
                    {cat.itemName}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${theme.pill}`}
                  >
                    {cat.category}
                  </span>
                </div>

                {confirmed ? (
                  <span className="rounded-md bg-emerald-100/80 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                    Selected: {confirmed.suggestions[0]?.vendorName || "Confirmed"}
                    {confirmed.suggestions[0]?.priceRange
                      ? ` · ${confirmed.suggestions[0].priceRange}`
                      : ""}
                  </span>
                ) : (
                  <span className="rounded-md border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-600">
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
                    <div className="mt-2.5 rounded-lg border border-slate-200 bg-white p-3.5 text-xs text-slate-600">
                      <p className="font-medium text-[#0F1E3D]">
                        Not able to find verified listings for {cat.itemName} near{" "}
                        {location}.
                      </p>
                      <p className="mt-1 text-slate-500">
                        Using a realistic average estimate for {location} that
                        you can edit anytime:
                      </p>
                      {estVal !== undefined && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          <label className="text-[11px] font-medium text-slate-700">
                            Estimated average ({currency}):
                          </label>
                          <NumericInput
                            min={0}
                            value={estVal}
                            onChangeNumber={(next) =>
                              setEstimateOverrides((p) => ({
                                ...p,
                                [cat.itemId]: next,
                              }))
                            }
                            className="w-28 rounded-lg border border-slate-300 px-2.5 py-1 font-mono text-xs text-[#0F1E3D] focus:border-[#1E4EEB] focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => confirmEstimateAndMaybeProceed(cat)}
                            className="rounded-lg bg-[#1E4EEB] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[#173DC2]"
                          >
                            Continue with {formatMoney(estVal, currency)} estimate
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
                        const missingPrice = needsEstimateFallback(s.priceRange);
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
                                {missingPrice && estVal !== undefined
                                  ? `Est. avg: ${formatMoney(estVal, currency)}`
                                  : s.priceRange}
                                {(s.isEstimate || missingPrice) && (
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
                      <NumericInput
                        min={0}
                        aria-label={`Custom vendor price for ${cat.itemName}`}
                        value={draft.price === "" ? "" : Number(draft.price)}
                        onChangeEmpty={() =>
                          setCustomDrafts((p) => ({
                            ...p,
                            [cat.itemId]: { ...draft, price: "" },
                          }))
                        }
                        onChangeNumber={(next) =>
                          setCustomDrafts((p) => ({
                            ...p,
                            [cat.itemId]: { ...draft, price: String(next) },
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

      {onAddExtraService && (
        <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-3.5">
          {!showAddExtra ? (
            <button
              type="button"
              disabled={isBusy || addingExtra}
              onClick={() => setShowAddExtra(true)}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg py-1 text-xs font-medium text-[#1E4EEB] transition hover:bg-blue-50/70"
            >
              <span>+ Add another service or vendor (keeps existing search results)</span>
            </button>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#0F1E3D]">
                  Add Missing Service
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddExtra(false)}
                  className="text-[11px] text-slate-500 hover:text-slate-700"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_160px]">
                <input
                  type="text"
                  value={extraName}
                  onChange={(e) => setExtraName(e.target.value)}
                  placeholder="Service name (e.g. Drone Video, Live Band, Stage Lighting)"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0F1E3D] focus:border-[#1E4EEB] focus:outline-none"
                />
                <select
                  value={extraCategory}
                  onChange={(e) => setExtraCategory(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-[#0F1E3D] focus:border-[#1E4EEB] focus:outline-none"
                >
                  {[
                    "Food & Beverage",
                    "AV & Tech",
                    "Decor & Stage",
                    "Media & Photo",
                    "Venue & Furniture",
                    "Entertainment",
                    "Logistics & Staff",
                  ].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                  <option value="__other__">Other (specify)</option>
                </select>
              </div>

              {extraCategory === "__other__" && (
                <input
                  type="text"
                  value={extraCustomCategory}
                  onChange={(e) => setExtraCustomCategory(e.target.value)}
                  placeholder="Specify category (e.g. Hospitality, Merchandise)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0F1E3D] focus:border-[#1E4EEB] focus:outline-none"
                />
              )}

              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-slate-700">
                  <input
                    type="radio"
                    name="extra-service-mode"
                    checked={extraMode === "search"}
                    onChange={() => setExtraMode("search")}
                    className="accent-[#1E4EEB]"
                  />
                  <span>Search near {location}</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-emerald-700">
                  <input
                    type="radio"
                    name="extra-service-mode"
                    checked={extraMode === "own"}
                    onChange={() => setExtraMode("own")}
                    className="accent-emerald-600"
                  />
                  <span>Enter my own vendor</span>
                </label>
              </div>

              {extraMode === "own" && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_150px]">
                  <input
                    type="text"
                    value={extraVendorName}
                    onChange={(e) => setExtraVendorName(e.target.value)}
                    placeholder="Vendor name"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0F1E3D] focus:border-[#1E4EEB] focus:outline-none"
                  />
                  <NumericInput
                    min={0}
                    value={extraVendorPrice === "" ? "" : Number(extraVendorPrice)}
                    onChangeEmpty={() => setExtraVendorPrice("")}
                    onChangeNumber={(next) => setExtraVendorPrice(String(next))}
                    placeholder={`Price (${currency})`}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-[#0F1E3D] focus:border-[#1E4EEB] focus:outline-none"
                  />
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={
                    isBusy ||
                    addingExtra ||
                    !extraName.trim() ||
                    (extraCategory === "__other__" &&
                      !extraCustomCategory.trim()) ||
                    (extraMode === "own" && !extraVendorName.trim())
                  }
                  onClick={async () => {
                    if (!extraName.trim()) return;
                    const resolvedCategory =
                      extraCategory === "__other__"
                        ? extraCustomCategory.trim() || "Custom Service"
                        : extraCategory;
                    setAddingExtra(true);
                    try {
                      await onAddExtraService({
                        itemName: extraName.trim(),
                        category: resolvedCategory,
                        hasOwnVendor: extraMode === "own",
                        ownVendorName: extraVendorName.trim(),
                        ownVendorPrice:
                          extraVendorPrice === "" ? "" : Number(extraVendorPrice),
                      });
                      setExtraName("");
                      setExtraCustomCategory("");
                      setExtraVendorName("");
                      setExtraVendorPrice("");
                      setShowAddExtra(false);
                    } finally {
                      setAddingExtra(false);
                    }
                  }}
                  className="rounded-lg bg-[#1E4EEB] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[#173DC2] disabled:opacity-50"
                >
                  {addingExtra
                    ? "Searching..."
                    : extraMode === "search"
                      ? "Search & Add Service"
                      : "Add Vendor"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      </div>

      <div className="mt-3.5 flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <button
          type="button"
          disabled={isBusy}
          onClick={onBackToIntake}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
        >
          Back
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={proceedWithRemainingDefaults}
          className="rounded-xl bg-[#1E4EEB] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#173DC2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4EEB]/40 disabled:opacity-60"
        >
          {allConfirmed ? "Create My Plan" : "Create Plan with Selections"}
        </button>
      </div>
    </div>
  );
}
