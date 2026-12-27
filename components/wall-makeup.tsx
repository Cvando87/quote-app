"use client";

import { useEffect, useState } from "react";
import { formatSixteenths, parseInchPart } from "@/lib/format";
import {
  WALL_KINDS,
  WALL_LABELS,
  WALL_LAYER_PRESETS,
  assemblyThickness,
  defaultWallAssemblies,
  uid,
  wallThickness,
  type WallAssemblies,
  type WallKind,
  type WallLayer,
} from "@/lib/types";

export function WallKindSelect({
  value,
  onChange,
  assemblies,
}: {
  value: WallKind;
  onChange: (kind: WallKind) => void;
  assemblies?: WallAssemblies | null;
}) {
  return (
    <label className="wall-kind-pick">
      Wall type
      <select value={value} onChange={(event) => onChange(event.target.value as WallKind)}>
        {WALL_KINDS.map((kind) => (
          <option key={kind} value={kind}>
            {WALL_LABELS[kind]} · {formatSixteenths(wallThickness(kind, assemblies))}
          </option>
        ))}
      </select>
    </label>
  );
}

export function WallMakeupEditor({
  kind,
  assemblies,
  onChange,
}: {
  kind: WallKind;
  assemblies: WallAssemblies;
  onChange: (next: WallAssemblies) => void;
}) {
  const layers = assemblies[kind] ?? [];
  const [preset, setPreset] = useState(WALL_LAYER_PRESETS.find((item) => item.name === "Siding")?.name ?? WALL_LAYER_PRESETS[0].name);

  function write(nextLayers: WallLayer[]) {
    onChange({ ...assemblies, [kind]: kind === "divider" ? [] : nextLayers });
  }

  if (kind === "divider") {
    return <p className="panel-copy">A room divider has no thickness.</p>;
  }

  return (
    <div className="wall-makeup">
      <div className="wall-makeup-head">
        <strong>Wall makeup</strong>
        <span>{formatSixteenths(assemblyThickness(layers) || wallThickness(kind, assemblies))} thick</span>
      </div>
      <ul>
        {layers.map((item, index) => (
          <li key={item.id}>
            <input
              value={item.name}
              aria-label={`Layer ${index + 1} name`}
              onChange={(event) => {
                write(layers.map((layer) => (layer.id === item.id ? { ...layer, name: event.target.value } : layer)));
              }}
            />
            <LayerThickness
              inches={item.thicknessIn}
              onCommit={(thicknessIn) => {
                write(layers.map((layer) => (layer.id === item.id ? { ...layer, thicknessIn } : layer)));
              }}
            />
            <button type="button" className="btn" onClick={() => write(layers.filter((layer) => layer.id !== item.id))}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      <div className="wall-makeup-add">
        <select value={preset} onChange={(event) => setPreset(event.target.value)} aria-label="Layer to add">
          {WALL_LAYER_PRESETS.map((item) => (
            <option key={item.name} value={item.name}>
              {item.name} · {formatSixteenths(item.thicknessIn)}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="btn"
          onClick={() => {
            const chosen = WALL_LAYER_PRESETS.find((item) => item.name === preset) ?? WALL_LAYER_PRESETS[0];
            write([...layers, { id: uid("wl"), name: chosen.name, thicknessIn: chosen.thicknessIn }]);
          }}
        >
          Add layer
        </button>
        <button type="button" className="btn" onClick={() => write(defaultWallAssemblies()[kind])}>
          Reset makeup
        </button>
      </div>
      <p className="panel-copy">Adding OSB, siding, or another layer thickens every {WALL_LABELS[kind].toLowerCase()} on this plan.</p>
    </div>
  );
}

function LayerThickness({ inches, onCommit }: { inches: number; onCommit: (inches: number) => void }) {
  const [text, setText] = useState(formatSixteenths(inches));
  useEffect(() => setText(formatSixteenths(inches)), [inches]);
  return (
    <input
      value={text}
      inputMode="decimal"
      aria-label="Layer thickness"
      onChange={(event) => setText(event.target.value)}
      onBlur={() => {
        const parsed = parseInchPart(text);
        if (parsed === null || parsed < 0 || parsed > 48) {
          setText(formatSixteenths(inches));
          return;
        }
        onCommit(parsed);
        setText(formatSixteenths(parsed));
      }}
    />
  );
}
