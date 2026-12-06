const TZ = "Asia/Kolkata";

export function fmtDate(d: string | Date | null | undefined) {
  if (!d) return "–";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: TZ }).format(new Date(d));
}

export function fmtDateTime(d: string | Date | null | undefined) {
  if (!d) return "–";
  const dt = new Date(d);
  const t = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ }).format(dt);
  return `${fmtDate(dt)}, ${t}`;
}

export function daysSince(d: string | Date | null | undefined) {
  if (!d) return 0;
  return Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / 86400000));
}

export function fmtNum(n: number | null | undefined) {
  if (n === null || n === undefined) return "–";
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, "");
}

export function pct(score: number, max: number) {
  if (!max) return "–";
  return `${Math.round((score / max) * 1000) / 10}%`;
}
