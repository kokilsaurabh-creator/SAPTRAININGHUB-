export default function Loading() {
  return (
    <div className="mx-auto max-w-5xl animate-pulse">
      <div className="mb-5 h-12 rounded-lg bg-slate-200" />
      <div className="grid gap-6 lg:grid-cols-[1fr_220px]">
        <div className="h-96 rounded-xl bg-slate-200" />
        <div className="h-60 rounded-xl bg-slate-200" />
      </div>
    </div>
  );
}
