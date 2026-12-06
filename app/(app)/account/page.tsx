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
        <div className="mb-5 rounded-2xl bg-ink-950 p-6 text-white">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-400">Welcome to Expound</p>
          <h2 className="mt-2 text-xl text-white">Hello {u.name.split(" ")[0]}, let us get you set up.</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            {u.role === "trainee"
              ? "This is where your SAP S/4HANA consultant journey is tracked – your topics, learning material, quizzes and results. First, choose a password only you know."
              : "This is where you guide trainees through the SAP programme – unlock quizzes, review papers and track progress. First, choose a password only you know."}
          </p>
        </div>
      )}
      <div className="card card-pad">
        <h2 className="mb-4">Change password</h2>
        <PasswordForm forced={u.must_change_password} />
      </div>
    </div>
  );
}
