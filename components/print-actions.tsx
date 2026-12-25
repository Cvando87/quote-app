"use client";

export function PrintActions({ title }: { title: string }) {
  return (
    <div className="print-actions no-print">
      <p>{title}</p>
      <button type="button" className="btn primary" onClick={() => window.print()}>
        Save as PDF
      </button>
    </div>
  );
}
