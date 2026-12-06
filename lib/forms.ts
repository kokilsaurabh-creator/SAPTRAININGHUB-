import { UserError } from "./action";

export const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
export const optStr = (fd: FormData, k: string) => str(fd, k) || null;
export function optInt(fd: FormData, k: string, label: string, min = 0): number | null {
  const v = str(fd, k);
  if (!v) return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min) throw new UserError(`${label} must be a whole number${min > 0 ? ` of at least ${min}` : ""}.`);
  return n;
}
export function reqInt(fd: FormData, k: string, label: string, min = 0): number {
  const n = optInt(fd, k, label, min);
  if (n === null) throw new UserError(`${label} is required.`);
  return n;
}
export const bool = (fd: FormData, k: string) => fd.get(k) === "on" || fd.get(k) === "true";
export function required(v: string, label: string) {
  if (!v) throw new UserError(`${label} is required.`);
  return v;
}
export function url(v: string | null) {
  if (!v) return null;
  try {
    const u = new URL(v);
    if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error();
    return u.toString();
  } catch {
    throw new UserError("Link must be a full web address starting with https://");
  }
}
