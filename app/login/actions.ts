"use server";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { SESSION_COOKIE, SESSION_DAYS, signSession } from "@/lib/session";

export type LoginState = { error?: string } | undefined;

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const code = String(form.get("code") ?? "").trim().toUpperCase();
  const password = String(form.get("password") ?? "");
  if (!code || !password) return { error: "Enter your user code and password." };
  const sql = db();

  const lock = await sql`select locked_until from login_attempts where code = ${code} and locked_until > now()`;
  if (lock.length) {
    const mins = Math.ceil((new Date(lock[0].locked_until).getTime() - Date.now()) / 60000);
    return { error: `Too many failed attempts. Try again in ${mins} minute${mins === 1 ? "" : "s"}.` };
  }

  const rows = await sql`select id, password_hash, role, must_change_password from users where code = ${code} and active = true`;
  const user = rows[0];
  const ok = user ? await bcrypt.compare(password, user.password_hash) : false;
  if (!ok) {
    await sql`insert into login_attempts (code, failures) values (${code}, 1)
      on conflict (code) do update set
        failures = case when login_attempts.locked_until is not null and login_attempts.locked_until <= now() then 1 else login_attempts.failures + 1 end,
        locked_until = case when login_attempts.locked_until is not null and login_attempts.locked_until <= now() then null else login_attempts.locked_until end`;
    await sql`update login_attempts set locked_until = now() + interval '10 minutes', failures = 0 where code = ${code} and failures >= 5`;
    return { error: "Wrong user code or password." };
  }
  await sql`delete from login_attempts where code = ${code}`;

  const store = await cookies();
  store.set(SESSION_COOKIE, await signSession(user.id), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
  redirect(user.must_change_password ? "/account" : user.role === "trainee" ? "/learn" : "/mentor");
}

export async function logout() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  redirect("/login");
}
