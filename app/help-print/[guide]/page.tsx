import { notFound } from "next/navigation";
import { requirePage } from "@/lib/auth";
import { guidesFor, loadGuide, type GuideKey } from "@/lib/guide";
import { Logo } from "@/components/Logo";
import PrintButton from "./PrintButton";

export const dynamic = "force-dynamic";

export default async function PrintGuide({ params }: { params: Promise<{ guide: string }> }) {
  const u = await requirePage();
  const key = (await params).guide as GuideKey;
  if (!guidesFor(u.role).includes(key)) notFound();
  const g = await loadGuide(key);
  const today = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date());
  return (
    <main className="mx-auto max-w-3xl bg-white px-6 py-8 print:px-0 print:py-0">
      <div className="no-print mb-6 flex items-center justify-between rounded-lg bg-slate-100 px-4 py-3 text-sm text-slate-600">
        <span>Choose <b>Save as PDF</b> as the printer to download this guide.</span>
        <PrintButton />
      </div>
      <header className="mb-8 flex items-center justify-between border-b border-slate-200 pb-5">
        <Logo dark />
        <div className="text-right text-xs text-slate-500">{g.title}<br />{today}</div>
      </header>
      <article className="guide" dangerouslySetInnerHTML={{ __html: g.html }} />
      <footer className="mt-10 border-t border-slate-200 pt-4 text-xs text-slate-400">Expound Technivo Pvt Ltd · SAP Training Hub · For internal training use</footer>
    </main>
  );
}
