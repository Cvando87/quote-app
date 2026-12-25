export type SnapMode = 0 | 1 | 6;

const KEY = "tsc-snap-mode";

export function readSnapMode(): SnapMode {
  if (typeof window === "undefined") return 1;
  const stored = window.localStorage.getItem(KEY);
  if (stored === "0" || stored === "1" || stored === "6") return Number(stored) as SnapMode;
  return window.matchMedia("(max-width: 767px)").matches ? 6 : 1;
}

export function writeSnapMode(mode: SnapMode) {
  window.localStorage.setItem(KEY, String(mode));
}

export function snapModeLabel(mode: number): string {
  if (mode <= 0) return "FREE";
  if (mode === 1) return '1" SNAP';
  return `${mode}" SNAP`;
}
