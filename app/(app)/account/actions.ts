"use server";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAction, homeFor } from "@/lib/auth";

export type PwState = { error?: string; ok?: string } | undefined;

export async function changePassword(_p: PwState, form: FormData): Promise<PwState> {
  const u = await requireAction(undefined, { allowMustChange: true });
  const current = String(form.get("current") ?? "");
  const next = String(form.get("next") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  if (next.length < 8) return { error: "New password must be at least 8 characters." };
  if (next !== confirm) return { error: "The two new passwords do not match." };
  if (next === current) return { error: "Choose a password different from the current one." };
  const sql = db();
  const rows = await sql`select password_hash from users where id = ${u.id}`;
  if (!rows[0] || !(await bcrypt.compare(current, rows[0].password_hash))) return { error: "Current password is wrong." };
  const hash = await bcrypt.hash(next, 10);
  await sql`update users set password_hash = ${hash}, must_change_password = false where id = ${u.id}`;
  if (u.must_change_password) redirect(homeFor(u));
  return { ok: "Password changed." };
}
