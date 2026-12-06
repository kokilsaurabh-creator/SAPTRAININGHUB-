import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { guidesFor, loadGuide, type GuideKey } from "@/lib/guide";
import { Icon } from "@/components/icons";

export const metadata = { title: "Help" };

export default async function HelpPage({ searchParams }: { searchParams: Promise<{ g?: string }> }) {
  const u = await requirePage();
  const allowed = guidesFor(u.role);
  const want = (await searchParams).g as GuideKey | undefined;
  const key = want && allowed.includes(want) ? want : allowed[0];
  const guide = await loadGuide(key);

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">Help</p>
          <h1 className="mt-1">{guide.title}</h1>
          <p className="muted mt-1">Step-by-step instructions for everything you do in the <span className="font-medium text-sky-600">SAP</span> Training Hub.</p>
        </div>
        <a href={`/help-print/${key}`} target="_blank" rel="noopener" className="btn-secondary">
          <Icon name="doc" className="h-4 w-4" /> Download PDF
        </a>
      </div>

      {allowed.length > 1 && (
        <div className="mb-6 inline-flex rounded-lg bg-slate-100 p-1">
          {allowed.map((g) => (
            <Link key={g} href={`/help?g=${g}`} className={`rounded-md px-4 py-1.5 text-sm font-medium ${g === key ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>
              {g === "mentor" ? "Mentor Guide" : g === "admin" ? "Admin Guide" : "Trainee Guide"}
            </Link>
          ))}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
        <nav className="hidden lg:block">
          <div className="sticky top-6">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">On this page</div>
            <ul className="space-y-1 border-l border-slate-200">
              {guide.toc.map((t) => (
                <li key={t.id}><a href={`#${t.id}`} className="-ml-px block border-l border-transparent py-1 pl-3 text-sm text-slate-600 hover:border-indigo-400 hover:text-slate-900">{t.text}</a></li>
              ))}
            </ul>
          </div>
        </nav>
        <article className="card guide min-w-0 p-6 sm:p-8" dangerouslySetInnerHTML={{ __html: guide.html }} />
      </div>
    </div>
  );
}
