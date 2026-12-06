"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "./Logo";

type Item = { href: string; label: string; icon: string; disabled?: boolean; note?: string; external?: boolean };
type Group = { title?: string; items: Item[] };

const ICONS: Record<string, string> = {
  path: "M4 19h16M4 5h16M4 12h10",
  results: "M9 17V9m4 8V5m4 12v-6M5 21h14",
  account: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0",
  home: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  users: "M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-6 9a6 6 0 0 1 12 0m-2 0a6 6 0 0 1 10-4.5",
  content: "M4 5h16v14H4zM4 9h16M9 9v10",
  quiz: "M9 9a3 3 0 1 1 4 2.8c-.6.3-1 .9-1 1.6V14m0 4h.01",
  import: "M12 3v12m0 0-4-4m4 4 4-4M4 17v3h16v-3",
  export: "M12 15V3m0 0L8 7m4-4 4 4M4 17v3h16v-3",
  perf: "M3 17l6-6 4 4 8-8",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V13M12 16.5h.01",
  guide: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5z",
};

function Icon({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[name] ?? ICONS.path} />
    </svg>
  );
}

export default function Sidebar({ role, name, code, logout }: { role: string; name: string; code: string; logout: () => Promise<void> }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const staff = role === "admin" || role === "mentor";
  const groups: Group[] = staff
    ? [
        {
          items: [
            { href: "/mentor", label: "Overview", icon: "home" },
            { href: "/mentor/trainees", label: "Trainees", icon: "users" },
            { href: "/api/export", label: "Export results", icon: "export", external: true },
          ],
        },
        ...(role === "admin"
          ? [{
              title: "Admin",
              items: [
                { href: "/admin/users", label: "Users", icon: "account" },
                { href: "/admin/content", label: "Content", icon: "content" },
                { href: "/admin/quizzes", label: "Quizzes", icon: "quiz" },
                { href: "/admin/import", label: "Import questions", icon: "import" },
              ],
            }]
          : []),
        ...(role === "mentor"
          ? [{
              title: "My learning",
              items: [
                { href: "/learn", label: "My learning", icon: "path" },
                { href: "/results", label: "My results", icon: "results" },
              ],
            }]
          : []),
        { title: "Segments", items: [{ href: "#", label: "Performance", icon: "perf", disabled: true, note: "Coming soon" }] },
        { items: [{ href: "/help", label: "Help", icon: "help" }, { href: "/guide", label: "Programme guide", icon: "guide" }, { href: "/account", label: "Account", icon: "account" }] },
      ]
    : [
        {
          items: [
            { href: "/learn", label: "My journey", icon: "path" },
            { href: "/results", label: "My results", icon: "results" },
            { href: "/guide", label: "Programme guide", icon: "guide" },
            { href: "/help", label: "Help", icon: "help" },
            { href: "/account", label: "Account", icon: "account" },
          ],
        },
      ];

  const isActive = (href: string) =>
    href === "/mentor" ? path === "/mentor" || path.startsWith("/mentor/review") : path === href || path.startsWith(href + "/");

  const nav = (
    <nav className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4">
      {groups.map((g, i) => (
        <div key={i}>
          {g.title && <div className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{g.title}</div>}
          <ul className="space-y-0.5">
            {g.items.map((it) =>
              it.disabled ? (
                <li key={it.label}>
                  <span className="flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-500" title="Coming soon">
                    <Icon name={it.icon} />
                    <span className="flex-1">{it.label}</span>
                    <span className="rounded bg-ink-800 px-1.5 py-0.5 text-[10px] text-slate-400">{it.note}</span>
                  </span>
                </li>
              ) : it.external ? (
                <li key={it.href}>
                  <a href={it.href} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-ink-800 hover:text-white">
                    <Icon name={it.icon} />
                    {it.label}
                  </a>
                </li>
              ) : (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    onClick={() => setOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${isActive(it.href) ? "bg-indigo-600 text-white" : "text-slate-300 hover:bg-ink-800 hover:text-white"}`}
                  >
                    <Icon name={it.icon} />
                    {it.label}
                  </Link>
                </li>
              ),
            )}
          </ul>
        </div>
      ))}
    </nav>
  );

  const footer = (
    <div className="border-t border-ink-800 p-3">
      <div className="flex items-center gap-3 px-2 py-1.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-ink-700 text-xs font-semibold text-white">
          {name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
        </div>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate text-sm text-white">{name}</div>
          <div className="text-xs capitalize text-slate-400">{code} · {role}</div>
        </div>
      </div>
      <form action={logout}>
        <button className="mt-1 w-full rounded-lg px-3 py-2 text-left text-sm text-slate-400 hover:bg-ink-800 hover:text-white cursor-pointer">Sign out</button>
      </form>
    </div>
  );

  return (
    <>
      <header className="sticky top-0 z-30 flex items-center justify-between bg-ink-950 px-4 py-3 lg:hidden">
        <Logo />
        <button onClick={() => setOpen(true)} className="rounded-lg p-2 text-slate-300 hover:bg-ink-800" aria-label="Open menu">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2}><path d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
      </header>
      {open && <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-ink-950 transition-transform lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex items-center justify-between px-5 py-5">
          <Logo />
          <button onClick={() => setOpen(false)} className="rounded p-1 text-slate-400 lg:hidden" aria-label="Close menu"><svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2}><path d="M6 6l12 12M18 6 6 18" /></svg></button>
        </div>
        {nav}
        {footer}
      </aside>
    </>
  );
}
