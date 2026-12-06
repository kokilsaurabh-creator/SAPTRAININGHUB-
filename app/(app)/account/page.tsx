import { requirePage } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import PasswordForm from "./PasswordForm";

export const metadata = { title: "Account" };

export default async function AccountPage() {
  const u = await requirePage(undefined, { allowMustChange: true });
  return (
    <div className="max-w-xl">
      <PageHeader title="Account" subtitle={`${u.name} · ${u.code}`} />
      {u.must_change_password && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Welcome! Please set your own password before you continue.
        </div>
      )}
      <div className="card card-pad">
        <h2 className="mb-4">Change password</h2>
        <PasswordForm forced={u.must_change_password} />
      </div>
    </div>
  );
}
