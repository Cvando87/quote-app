"use client";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="app gate">
      <section className="gate-copy">
        <h1>The sketch could not be opened</h1>
        <p>Try again. If it keeps happening, go back to the project list.</p>
        <button type="button" className="btn primary" onClick={() => reset()}>
          Try again
        </button>
      </section>
    </main>
  );
}
