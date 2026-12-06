export function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white shadow">SA</div>
      <div className="leading-tight">
        <div className={`text-[15px] font-semibold ${dark ? "text-slate-900" : "text-white"}`}>SCM Academy</div>
        <div className={`text-xs ${dark ? "text-slate-500" : "text-slate-400"}`}>Expound Technivo</div>
      </div>
    </div>
  );
}
