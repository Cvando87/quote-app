"use client";

import { useEffect, useRef, useState } from "react";
import { formatInches, lengthParts, parseInchPart, parseLengthToInches } from "@/lib/format";
import type { LengthAnchor } from "@/lib/resize";

export function MeasureFields({
  length,
  width,
  lengthLabel = "Length",
  widthLabel = "Width",
  onLength,
  onWidth,
  onBlur,
}: {
  length: number;
  width?: number | null;
  lengthLabel?: string;
  widthLabel?: string;
  onLength: (inches: number, anchor: LengthAnchor) => void;
  onWidth?: (inches: number, anchor: LengthAnchor) => void;
  onBlur?: () => void;
}) {
  const [anchor, setAnchor] = useState<LengthAnchor>("start");
  return (
    <div className="measure-edit">
      <span className="field-label">Anchor</span>
      <div className="anchor-row" role="group" aria-label="Which end stays put">
        {(["start", "center", "end"] as const).map((value) => (
          <button key={value} type="button" className={anchor === value ? "chip on" : "chip"} aria-pressed={anchor === value} onClick={() => setAnchor(value)}>
            {value === "start" ? "Start" : value === "center" ? "Center" : "End"}
          </button>
        ))}
      </div>
      <LengthInputs label={lengthLabel} inches={length} onCommit={(inches) => onLength(inches, anchor)} onBlur={onBlur} />
      {width != null && onWidth ? <LengthInputs label={widthLabel} inches={width} onCommit={(inches) => onWidth(inches, anchor)} onBlur={onBlur} /> : null}
    </div>
  );
}

function LengthInputs({ label, inches, onCommit, onBlur }: { label: string; inches: number; onCommit: (inches: number) => void; onBlur?: () => void }) {
  const parts = lengthParts(inches);
  const [arch, setArch] = useState(formatInches(inches));
  const [feetText, setFeetText] = useState(String(parts.feet));
  const [inchText, setInchText] = useState(String(parts.inches));
  const focused = useRef<"arch" | "feet" | "inch" | null>(null);
  useEffect(() => {
    const next = lengthParts(inches);
    if (focused.current !== "arch") setArch(formatInches(inches));
    if (focused.current !== "feet") setFeetText(String(next.feet));
    if (focused.current !== "inch") setInchText(String(next.inches));
  }, [inches]);

  function commit(total: number) {
    if (!Number.isFinite(total) || total <= 0) return;
    onCommit(total);
  }

  return (
    <div className="length-inputs">
      <label>
        {label}
        <input
          aria-label={`${label} as feet and inches`}
          value={arch}
          inputMode="text"
          onFocus={() => { focused.current = "arch"; }}
          onBlur={() => { focused.current = null; onBlur?.(); }}
          onChange={(event) => {
            const text = event.target.value;
            setArch(text);
            const parsed = parseLengthToInches(text);
            if (parsed && parsed > 0) commit(parsed);
          }}
        />
      </label>
      <div className="pair">
        <label>
          Feet
          <input
            aria-label={`${label} feet`}
            inputMode="decimal"
            value={feetText}
            onFocus={() => { focused.current = "feet"; }}
            onBlur={() => { focused.current = null; onBlur?.(); }}
            onChange={(event) => {
              const text = event.target.value;
              setFeetText(text);
              const feet = Number(text);
              const inch = parseInchPart(inchText);
              if (text.trim() !== "" && Number.isFinite(feet) && inch !== null) commit(feet * 12 + inch);
            }}
          />
        </label>
        <label>
          Inches
          <input
            aria-label={`${label} inches`}
            inputMode="decimal"
            value={inchText}
            onFocus={() => { focused.current = "inch"; }}
            onBlur={() => { focused.current = null; onBlur?.(); }}
            onChange={(event) => {
              const text = event.target.value;
              setInchText(text);
              const inch = parseInchPart(text);
              const feet = Number(feetText);
              if (inch !== null && Number.isFinite(feet)) commit(feet * 12 + inch);
            }}
          />
        </label>
      </div>
    </div>
  );
}
