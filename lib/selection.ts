export type Selection =
  | { type: "wall"; id: string }
  | { type: "opening"; id: string }
  | { type: "symbol"; id: string }
  | { type: "manual-room"; id: string }
  | { type: "face"; x: number; y: number }
  | { type: "beam"; id: string }
  | { type: "post"; id: string }
  | { type: "span"; id: string }
  | { type: "stair"; id: string }
  | { type: "landing"; id: string }
  | { type: "zone"; id: string }
  | { type: "floor"; id: string }
  | { type: "callout"; id: string }
  | { type: "dimension"; id: string }
  | { type: "note"; id: string }
  | { type: "photo"; id: string }
  | { type: "markup"; id: string }
  | null;

export type Hit =
  | { type: "endpoint"; wallId: string; end: "a" | "b" }
  | { type: "symbol"; id: string }
  | { type: "opening"; id: string }
  | { type: "wall"; id: string }
  | { type: "manual-room"; id: string }
  | { type: "face"; x: number; y: number }
  | { type: "beam"; id: string }
  | { type: "post"; id: string }
  | { type: "span"; id: string }
  | { type: "stair"; id: string }
  | { type: "landing"; id: string }
  | { type: "zone"; id: string }
  | { type: "floor"; id: string }
  | { type: "callout"; id: string }
  | { type: "dimension"; id: string }
  | { type: "note"; id: string }
  | { type: "photo"; id: string }
  | { type: "markup"; id: string };
