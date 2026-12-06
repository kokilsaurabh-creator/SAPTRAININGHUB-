import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

let _sql: NeonQueryFunction<false, false> | null = null;

export function db() {
  if (!_sql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    _sql = neon(url);
  }
  return _sql;
}

export const num = (v: unknown): number => (v === null || v === undefined || v === "" ? 0 : Number(v));
export const numOrNull = (v: unknown): number | null => (v === null || v === undefined || v === "" ? null : Number(v));
