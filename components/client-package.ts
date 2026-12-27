"use client";

import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { PlanScene } from "@/components/plan-scene";
import { defaultView, fitView, levelBounds } from "@/lib/geometry";
import { packageBaseName, safeFilePart } from "@/lib/package-name";
import { buildWorkbook } from "@/lib/workbook";
import { zipStore, type ZipEntry } from "@/lib/zip-store";
import { defaultLayers, type PlanDocument, type ProjectRecord } from "@/lib/types";

const PAPER = "#f4f1e8";

function blobOf(bytes: Uint8Array, type: string): Blob {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy], { type });
}

function downloadBlob(blob: Blob, filename: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

export function downloadWorkbook(project: Pick<ProjectRecord, "clientName" | "clientPhone" | "clientEmail" | "jobAddress" | "notes">, document: PlanDocument) {
  const bytes = buildWorkbook(project, document);
  const base = packageBaseName(project.clientName);
  downloadBlob(blobOf(bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"), `${base}.xlsx`);
}

async function levelPng(level: PlanDocument["levels"][number], document: PlanDocument): Promise<Uint8Array> {
  const bounds = levelBounds(level);
  const view = bounds ? fitView(bounds, 1.3, 0.12) : defaultView(1.3);
  const host = window.document.createElement("div");
  host.style.cssText = "position:fixed;left:-12000px;top:0;width:1400px;height:1000px";
  window.document.body.appendChild(host);
  const root = createRoot(host);
  const width = 1400;
  const height = Math.max(480, Math.round(width * (view.h / Math.max(1, view.w))));
  root.render(
    createElement(
      "svg",
      { viewBox: `${view.x} ${view.y} ${view.w} ${view.h}`, width, height, xmlns: "http://www.w3.org/2000/svg" },
      createElement("rect", { x: view.x, y: view.y, width: view.w, height: view.h, fill: PAPER }),
      createElement(PlanScene, {
        level,
        view,
        feetPerSquare: document.feetPerSquare,
        snapInches: document.snapInches,
        showGrid: true,
        showMinor: false,
        showScale: true,
        interactive: false,
        pixelsPerInch: 8,
        selection: null,
        draft: null,
        chain: null,
        snapHint: null,
        layers: defaultLayers(),
        wallAssemblies: document.wallAssemblies,
      }),
    ),
  );
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const svg = host.querySelector("svg");
  const bytes = svg ? await svgToPng(svg, width, height) : new Uint8Array();
  root.unmount();
  host.remove();
  return bytes;
}

function svgToPng(svg: SVGSVGElement, width: number, height: number): Promise<Uint8Array> {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  const xml = new XMLSerializer().serializeToString(clone);
  const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml;charset=utf-8" }));
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const canvas = window.document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) {
        URL.revokeObjectURL(url);
        reject(new Error("canvas"));
        return;
      }
      context.fillStyle = PAPER;
      context.fillRect(0, 0, width, height);
      context.drawImage(image, 0, 0, width, height);
      canvas.toBlob(async (blob) => {
        URL.revokeObjectURL(url);
        if (!blob) {
          reject(new Error("png"));
          return;
        }
        resolve(new Uint8Array(await blob.arrayBuffer()));
      }, "image/png");
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("image"));
    };
    image.src = url;
  });
}

export async function downloadClientPackage(
  projectId: string,
  project: Pick<ProjectRecord, "clientName" | "clientPhone" | "clientEmail" | "jobAddress" | "notes">,
  document: PlanDocument,
) {
  const base = packageBaseName(project.clientName);
  const encoder = new TextEncoder();
  const entries: ZipEntry[] = [];
  const backup = {
    ...project,
    document,
  };
  entries.push({ name: `${base}.json`, data: encoder.encode(JSON.stringify(backup, null, 2)) });
  entries.push({ name: `${base}.xlsx`, data: buildWorkbook(project, document) });
  for (const level of document.levels) {
    const png = await levelPng(level, document);
    entries.push({ name: `${safeFilePart(level.name)}.png`, data: png });
  }
  for (const level of document.levels) {
    for (const photo of level.photos) {
      for (let index = 0; index < photo.imageIds.length; index += 1) {
        const imageId = photo.imageIds[index];
        const response = await fetch(`/api/projects/${projectId}/images/${imageId}`);
        if (!response.ok) continue;
        const bytes = new Uint8Array(await response.arrayBuffer());
        const ext = response.headers.get("content-type")?.includes("png") ? "png" : "jpg";
        entries.push({ name: `Photos/P${photo.n}_${index + 1}.${ext}`, data: bytes });
      }
    }
  }
  downloadBlob(blobOf(zipStore(entries), "application/zip"), `${base}.zip`);
}
