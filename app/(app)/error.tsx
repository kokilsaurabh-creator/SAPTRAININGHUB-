"use client";
export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card card-pad mx-auto max-w-lg text-center">
      <h2>Something went wrong</h2>
      <p className="muted mt-2">{error.message || "Please try again."}</p>
      <button className="btn-primary mt-4" onClick={reset}>Try again</button>
    </div>
  );
}
