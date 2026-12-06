import Link from "next/link";
export default function MineToggle({ mine, base }: { mine: boolean; base: string }) {
  const cls = (on: boolean) => `rounded-md px-3 py-1.5 text-sm font-medium ${on ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`;
  return (
    <div className="inline-flex rounded-lg bg-slate-100 p-1">
      <Link href={base} className={cls(!mine)}>All trainees</Link>
      <Link href={`${base}?mine=1`} className={cls(mine)}>My trainees</Link>
    </div>
  );
}
