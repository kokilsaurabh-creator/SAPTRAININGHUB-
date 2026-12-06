import { redirect } from "next/navigation";
import { getCurrentUser, homeFor } from "@/lib/auth";

export default async function Home() {
  const u = await getCurrentUser();
  if (!u) redirect("/login");
  redirect(u.must_change_password ? "/account" : homeFor(u));
}
