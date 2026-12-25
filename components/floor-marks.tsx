"use client";

import { useId } from "react";
import { signedArea } from "@/lib/geometry";
import { formatQuantity } from "@/lib/format";
import { polygonPoints } from "@/lib/placement";
import type { Selection } from "@/lib/selection";
import { FLOOR_LABELS, statusDash, statusTone, type FloorFinish, type FloorMaterial, type Level, type Point } from "@/lib/types";

const FILL: Record<FloorMaterial, string> = {
  tile: "#e7eef2",
  carpet: "#e7e0d2",
  hardwood: "#efe0c4",
  lvp: "#e8e2d4",
  concrete: "#e4e2dc",
  paver: "#e6d7c4",
};

export function FloorMarks({ level, selection }: { level: Level; selection: Selection }) {
  return (
    <g>
      {(level.floors ?? []).map((floor) => (
        <FloorMark key={floor.id} floor={floor} selected={selection?.type === "floor" && selection.id === floor.id} />
      ))}
    </g>
  );
}

function FloorMark({ floor, selected }: { floor: FloorFinish; selected: boolean }) {
  const clip = `floor-${useId().replace(/:/g, "")}`;
  const box = bounds(floor.points);
  const cx = (box.minX + box.maxX) / 2;
  const cy = (box.minY + box.maxY) / 2;
  const area = Math.abs(signedArea(floor.points)) / 144;
  const ink = statusTone(floor.status).ink;
  const label = `${FLOOR_LABELS[floor.material]} · ${formatQuantity(Math.round(area * 10) / 10)} SF`;
  return (
    <g>
      <defs>
        <clipPath id={clip}>
          <polygon points={polygonPoints(floor.points)} />
        </clipPath>
      </defs>
      <polygon
        points={polygonPoints(floor.points)}
        fill={FILL[floor.material]}
        fillOpacity={floor.status === "existing" ? 0.55 : floor.status === "remove" ? 0.35 : 0.92}
        stroke={selected ? "#c9863a" : ink}
        strokeWidth={selected ? 1.4 : 0.7}
        strokeDasharray={statusDash(floor.status)}
      />
      <g clipPath={`url(#${clip})`} transform={`rotate(${floor.grain} ${cx} ${cy})`}>
        <Hatch material={floor.material} box={box} />
      </g>
      <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle" fontSize={4.2} fontWeight={700} fill={ink}>
        {label}
      </text>
    </g>
  );
}

function Hatch({ material, box }: { material: FloorMaterial; box: Box }) {
  const pad = 24;
  const minX = box.minX - pad;
  const minY = box.minY - pad;
  const maxX = box.maxX + pad;
  const maxY = box.maxY + pad;
  if (material === "tile") {
    const lines = [];
    for (let x = Math.floor(minX / 12) * 12; x <= maxX; x += 12) {
      lines.push(<line key={`vx-${x}`} x1={x} y1={minY} x2={x} y2={maxY} stroke="#7d8b96" strokeWidth={0.35} />);
    }
    for (let y = Math.floor(minY / 12) * 12; y <= maxY; y += 12) {
      lines.push(<line key={`hy-${y}`} x1={minX} y1={y} x2={maxX} y2={y} stroke="#7d8b96" strokeWidth={0.35} />);
    }
    return <g>{lines}</g>;
  }
  if (material === "carpet") {
    const dots = [];
    let n = 0;
    for (let y = minY; y <= maxY; y += 4) {
      for (let x = minX + ((Math.round(y / 4) % 2) * 2); x <= maxX; x += 4) {
        dots.push(<circle key={n} cx={x} cy={y} r={0.45} fill="#8a7b62" />);
        n += 1;
      }
    }
    return <g>{dots}</g>;
  }
  if (material === "hardwood") {
    const lines = [];
    for (let y = Math.floor(minY / 4) * 4; y <= maxY; y += 4) {
      lines.push(<line key={y} x1={minX} y1={y} x2={maxX} y2={y} stroke="#b08958" strokeWidth={0.4} />);
    }
    return <g>{lines}</g>;
  }
  if (material === "lvp") {
    const planks = [];
    let row = 0;
    for (let y = Math.floor(minY / 6) * 6; y <= maxY; y += 6) {
      const shift = row % 2 === 0 ? 0 : 9;
      planks.push(<line key={`row-${y}`} x1={minX} y1={y} x2={maxX} y2={y} stroke="#9a8b72" strokeWidth={0.35} />);
      for (let x = Math.floor(minX / 18) * 18 + shift; x <= maxX; x += 18) {
        planks.push(<line key={`end-${y}-${x}`} x1={x} y1={y} x2={x} y2={y + 6} stroke="#9a8b72" strokeWidth={0.35} />);
      }
      row += 1;
    }
    return <g>{planks}</g>;
  }
  if (material === "concrete") {
    const specks = [];
    let n = 0;
    for (let y = minY; y <= maxY; y += 7) {
      for (let x = minX + ((Math.round(y) % 3) * 2); x <= maxX; x += 7) {
        specks.push(<circle key={n} cx={x} cy={y} r={0.7} fill="#8d8a82" />);
        specks.push(<circle key={`${n}-b`} cx={x + 3} cy={y + 2.5} r={0.4} fill="#6f6c66" />);
        n += 1;
      }
    }
    return <g>{specks}</g>;
  }
  const stones = [];
  let row = 0;
  for (let y = Math.floor(minY / 10) * 10; y <= maxY; y += 10) {
    const shift = row % 2 === 0 ? 0 : 7;
    for (let x = Math.floor(minX / 14) * 14 + shift; x <= maxX; x += 14) {
      stones.push(
        <rect key={`${x}-${y}`} x={x + 0.6} y={y + 0.6} width={12.4} height={8.4} fill="none" stroke="#8d7358" strokeWidth={0.4} />,
      );
    }
    row += 1;
  }
  return <g>{stones}</g>;
}

type Box = { minX: number; minY: number; maxX: number; maxY: number };

function bounds(points: Point[]): Box {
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
  return { minX, minY, maxX, maxY };
}
