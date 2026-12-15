"use client";

import { useEffect, useState } from "react";

interface NumericInputProps {
  id?: string;
  value: number | "";
  onChangeNumber: (next: number) => void;
  onChangeEmpty?: () => void;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}

/**
 * Controlled number input that keeps a local text draft while focused
 * so backspacing or typing over "0" never leaves a stuck leading zero.
 */
export function NumericInput({
  id,
  value,
  onChangeNumber,
  onChangeEmpty,
  min = 0,
  max,
  step = 1,
  placeholder,
  disabled,
  className,
  "aria-label": ariaLabel,
}: NumericInputProps) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(value === "" ? "" : String(value));

  useEffect(() => {
    if (!focused) {
      setDraft(value === "" ? "" : String(value));
    }
  }, [value, focused]);

  const clampValue = (num: number): number => {
    let out = Math.max(min, num);
    if (typeof max === "number") out = Math.min(max, out);
    return out;
  };

  return (
    <input
      id={id}
      type="number"
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      placeholder={placeholder}
      aria-label={ariaLabel}
      value={focused ? draft : value === "" ? "" : String(value)}
      onFocus={(e) => {
        setFocused(true);
        const initial = value === "" ? "" : String(value);
        setDraft(initial);
        if (initial === "0") {
          e.currentTarget.select();
        }
      }}
      onChange={(e) => {
        let raw = e.target.value;
        // Strip leading zeros on integer typing (e.g. "05" -> "5"), keep "0" or "0.5"
        if (/^0+\d/.test(raw)) {
          raw = raw.replace(/^0+(?=\d)/, "");
        }
        setDraft(raw);

        if (raw.trim() === "") {
          if (onChangeEmpty) {
            onChangeEmpty();
          } else {
            onChangeNumber(clampValue(0));
          }
          return;
        }

        const parsed = Number(raw);
        if (Number.isFinite(parsed)) {
          onChangeNumber(clampValue(parsed));
        }
      }}
      onBlur={() => {
        setFocused(false);
        if (draft.trim() === "") {
          if (onChangeEmpty) {
            onChangeEmpty();
            setDraft("");
          } else {
            const fallback = clampValue(0);
            onChangeNumber(fallback);
            setDraft(String(fallback));
          }
          return;
        }
        const parsed = Number(draft);
        if (Number.isFinite(parsed)) {
          const clamped = clampValue(parsed);
          onChangeNumber(clamped);
          setDraft(String(clamped));
        }
      }}
      className={className}
    />
  );
}
