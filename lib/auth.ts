import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { SESSION_COOKIE, verifySession } from "./session";

export type Role = "admin" | "mentor" | "trainee";
export type SessionUser = {
  id: string;
  code: string;
  name: string;
  email: string | null;
  role: Role;
  must_change_password: boolean;
};

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const uid = await verifySession(store.get(SESSION_COOKIE)?.value);
  if (!uid) return null;
  const sql = db();
  const rows = await sql`select id, code, name, email, role, must_change_password
    from users where id = ${uid} and active = true`;
  return (rows[0] as SessionUser) ?? null;
});

export const isStaff = (u: SessionUser) => u.role === "admin" || u.role === "mentor";

export function homeFor(u: SessionUser) {
  return isStaff(u) ? "/mentor" : "/learn";
}

/** For pages: redirects instead of throwing. */
export async function requirePage(roles?: Role[], opts?: { allowMustChange?: boolean }) {
  const u = await getCurrentUser();
  if (!u) redirect("/login");
  if (u.must_change_password && !opts?.allowMustChange) redirect("/account");
  if (roles && !roles.includes(u.role)) redirect(homeFor(u));
  return u;
}

/** For server actions and route handlers: throws. */
export async function requireAction(roles?: Role[], opts?: { allowMustChange?: boolean }) {
  const u = await getCurrentUser();
  if (!u) throw new Error("Not signed in");
  if (u.must_change_password && !opts?.allowMustChange) throw new Error("Change your password first");
  if (roles && !roles.includes(u.role)) throw new Error("Not allowed");
  return u;
}

export const STAFF: Role[] = ["admin", "mentor"];
export const ADMIN: Role[] = ["admin"];
export const TRAINEE: Role[] = ["trainee"];
/** Who can use the learner screens (/learn, quizzes, /results): trainees and mentors. */
export const LEARNER: Role[] = ["trainee", "mentor"];
