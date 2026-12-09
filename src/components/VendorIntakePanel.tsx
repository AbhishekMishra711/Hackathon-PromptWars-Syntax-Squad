"use client";

import type { CurrencyCode, VendorIntakeItem } from "@/types/planner";

interface VendorIntakePanelProps {
  items: VendorIntakeItem[];
  location: string;
  currency: CurrencyCode;
  onUpdateItem: (id: string, patch: Partial<VendorIntakeItem>) => void;
  onConfirm: () => void;
  isBusy: boolean;
}

export function VendorIntakePanel({
  items,
  location,
  currency,
  onUpdateItem,
  onConfirm,
  isBusy,
}: VendorIntakePanelProps) {
  return (
    <div className="rounded-[6px] border border-[#D8D1C3] bg-[#FBF9F4] p-4">
      <div className="border-b border-[#D8D1C3] pb-2.5">
        <h3 className="font-serif text-base font-medium text-[#1A1A1A]">
          Vendor Check Before Drafting Budget
        </h3>
        <p className="mt-0.5 text-xs text-[#5C574F]">
          Tell Workhorse if you already have a vendor for any item below.
          Otherwise, it will run a real web search near{" "}
          <span className="font-medium text-[#1A1A1A]">{location}</span>.
        </p>
      </div>

      <div className="mt-3 space-y-2.5">
        {items.map((item) => (
          <div
            key={item.id}
            className="rounded-[4px] border border-[#E2DDD1] bg-[#F6F3EC] p-3 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-medium text-[#1A1A1A]">
                  {item.itemName}
                </span>
                <span className="ml-2 text-[#5C574F]">({item.category})</span>
              </div>

              <div className="flex items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-1">
                  <input
                    type="radio"
                    name={`vendor-choice-${item.id}`}
                    checked={!item.hasOwnVendor}
                    onChange={() =>
                      onUpdateItem(item.id, { hasOwnVendor: false })
                    }
                    className="accent-[#3E5C76]"
                  />
                  <span className="text-[#3E5C76]">Search near {location}</span>
                </label>

                <label className="inline-flex cursor-pointer items-center gap-1">
                  <input
                    type="radio"
                    name={`vendor-choice-${item.id}`}
                    checked={item.hasOwnVendor}
                    onChange={() =>
                      onUpdateItem(item.id, { hasOwnVendor: true })
                    }
                    className="accent-[#4D7259]"
                  />
                  <span className="text-[#4D7259]">I have my own vendor</span>
                </label>
              </div>
            </div>

            {item.reason && (
              <p className="mt-1 text-[11px] text-[#5C574F]">{item.reason}</p>
            )}

            {item.hasOwnVendor && (
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_160px]">
                <input
                  type="text"
                  value={item.ownVendorName}
                  onChange={(e) =>
                    onUpdateItem(item.id, { ownVendorName: e.target.value })
                  }
                  placeholder="Vendor name"
                  className="rounded-[4px] border border-[#D8D1C3] bg-[#FBF9F4] px-2.5 py-1.5 text-xs text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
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
                  placeholder={`Quoted price (${currency})`}
                  className="rounded-[4px] border border-[#D8D1C3] bg-[#FBF9F4] px-2.5 py-1.5 font-mono text-xs text-[#1A1A1A] outline-none focus:border-[#1A1A1A]"
                />
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="mt-4 flex justify-end">
        <button
          type="button"
          disabled={isBusy}
          onClick={onConfirm}
          className="rounded-[4px] bg-[#D9481C] px-4 py-2 text-xs font-medium text-[#FBF9F4] hover:bg-[#B83B15] disabled:opacity-60"
        >
          {isBusy ? "Searching & Drafting..." : "Confirm Vendors & Build Plan"}
        </button>
      </div>
    </div>
  );
}
