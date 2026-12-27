import type { Point } from "./types";

const EIGHTHS = ["", " 1/8", " 1/4", " 3/8", " 1/2", " 5/8", " 3/4", " 7/8"];

const SIXTEENTHS = ["", " 1/16", " 1/8", " 3/16", " 1/4", " 5/16", " 3/8", " 7/16", " 1/2", " 9/16", " 5/8", " 11/16", " 3/4", " 13/16", " 7/8", " 15/16"];

export function formatSixteenths(total: number): string {
  const sign = total < 0 ? "-" : "";
  const sixteenths = Math.round(Math.abs(total) * 16);
  const whole = Math.floor(sixteenths / 16);
  return `${sign}${whole}${SIXTEENTHS[sixteenths % 16]}"`;
}

export function formatInches(total: number): string {
  const sign = total < 0 ? "-" : "";
  const eighths = Math.round(Math.abs(total) * 8);
  const whole = Math.floor(eighths / 8);
  const fraction = EIGHTHS[eighths % 8];
  const feet = Math.floor(whole / 12);
  const inches = whole % 12;
  if (feet === 0) return `${sign}${inches}${fraction}"`;
  return `${sign}${feet}'-${inches}${fraction}"`;
}

export function lengthParts(total: number): { feet: number; inches: number } {
  const eighths = Math.round(Math.abs(total) * 8) / 8;
  const feet = Math.trunc(eighths / 12);
  const inches = Math.round((eighths - feet * 12) * 1000) / 1000;
  return { feet: total < 0 ? -feet : feet, inches };
}

export function formatQuantity(value: number): string {
  if (!Number.isFinite(value)) return "0";
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function formatJobDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return iso.trim();
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/Detroit",
  }).format(date);
}

/** Inches field: 3.5, 3 1/2, 1/2, or 3-1/2. */
export function parseInchPart(raw: string): number | null {
  const text = raw.trim().toLowerCase().replace(/[″”]/g, '"').replace(/"$/, "").trim();
  if (!text) return 0;
  const mixed = text.match(/^(\d+(?:\.\d+)?)\s*(?:-|\s)\s*(\d+)\s*\/\s*(\d+)$/);
  if (mixed) {
    const den = Number(mixed[3]);
    if (den === 0) return null;
    return Number(mixed[1]) + Number(mixed[2]) / den;
  }
  const frac = text.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (frac) {
    const den = Number(frac[2]);
    if (den === 0) return null;
    return Number(frac[1]) / den;
  }
  const num = text.match(/^(\d+(?:\.\d+)?)$/);
  if (num) return Number(num[1]);
  return null;
}

/** Bare numbers are feet. Use 14'-3", 14'-3 1/2", 10-6, or 6" when inches matter. */
export function parseLengthToInches(raw: string): number | null {
  const text = raw.trim().toLowerCase().replace(/[′’]/g, "'").replace(/[″”]/g, '"');
  if (!text) return null;
  const feetInches = text.match(/^(-?\d+(?:\.\d+)?)\s*'\s*-?\s*(\d+(?:\.\d+)?)?(?:\s+|-)?(?:(\d+)\s*\/\s*(\d+))?\s*"?$/);
  if (feetInches) {
    const feet = Number(feetInches[1]);
    const inches = feetInches[2] ? Number(feetInches[2]) : 0;
    const den = feetInches[4] ? Number(feetInches[4]) : 0;
    const fraction = den ? Number(feetInches[3]) / den : 0;
    if (den === 0 && feetInches[3]) return null;
    return feet * 12 + inches + fraction;
  }
  const compact = text.replace(/\s+/g, "");
  const dashed = compact.match(/^(-?\d+)-(\d+(?:\.\d+)?)"?$/);
  if (dashed) return Number(dashed[1]) * 12 + Number(dashed[2]);
  const onlyInches = compact.match(/^(-?\d+(?:\.\d+)?)"$/);
  if (onlyInches) return Number(onlyInches[1]);
  const inchFraction = text.match(/^(\d+(?:\.\d+)?)?\s*(\d+)\s*\/\s*(\d+)\s*"?$/);
  if (inchFraction && inchFraction[3] !== "0") {
    return (inchFraction[1] ? Number(inchFraction[1]) : 0) + Number(inchFraction[2]) / Number(inchFraction[3]);
  }
  const onlyFeet = compact.match(/^(-?\d+(?:\.\d+)?)(?:'|ft|feet)$/);
  if (onlyFeet) return Number(onlyFeet[1]) * 12;
  const bare = compact.match(/^(-?\d+(?:\.\d+)?)$/);
  if (bare) return Number(bare[1]) * 12;
  return null;
}

export function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "plan";
}

export function rectangleSize(points: Point[]): { width: number; height: number } | null {
  if (points.length < 4) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }
  const width = maxX - minX;
  const height = maxY - minY;
  if (width < 1 || height < 1) return null;
  for (let index = 0; index < points.length; index += 1) {
    const next = points[(index + 1) % points.length];
    const dx = Math.abs(next.x - points[index].x);
    const dy = Math.abs(next.y - points[index].y);
    if (dx > 0.8 && dy > 0.8) return null;
  }
  let sum = 0;
  for (let index = 0; index < points.length; index += 1) {
    const next = points[(index + 1) % points.length];
    sum += points[index].x * next.y - next.x * points[index].y;
  }
  const area = Math.abs(sum) / 2;
  if (Math.abs(area - width * height) > 4) return null;
  return { width, height };
}
