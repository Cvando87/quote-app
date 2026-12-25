"use client";

import type { SnapMode } from "@/lib/snap-mode";

const MODES: Array<{ id: SnapMode; label: string }> = [
  { id: 6, label: '6"' },
  { id: 1, label: '1"' },
  { id: 0, label: "Free" },
];

export function SnapPicks({ value, onChange }: { value: SnapMode; onChange: (mode: SnapMode) => void }) {
  return (
    <div className="snap-picks" role="group" aria-label="Snap increment">
      {MODES.map((mode) => (
        <button
          key={mode.id}
          type="button"
          className={value === mode.id ? "chip on" : "chip"}
          aria-pressed={value === mode.id}
          onClick={() => onChange(mode.id)}
        >
          {mode.label}
        </button>
      ))}
    </div>
  );
}
