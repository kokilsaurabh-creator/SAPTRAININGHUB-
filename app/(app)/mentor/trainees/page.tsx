import { STAFF, requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { traineeSummaries } from "@/lib/mentor";
import { sweepExpired } from "@/lib/quiz";
import { PageHeader } from "@/components/ui";
import TraineeTable from "@/components/TraineeTable";
import MineToggle from "@/components/MineToggle";

export const metadata = { title: "Trainees" };

export default async function TraineesPage({ searchParams }: { searchParams: Promise<{ mine?: string }> }) {
  const u = await requirePage(STAFF);
  await sweepExpired();
  const mine = (await searchParams).mine === "1";
  const [rows, [{ n }]] = await Promise.all([traineeSummaries(mine ? u.id : null), db()`select count(*)::int as n from topics where active`]);
  return (
    <div>
      <PageHeader title="Trainees" subtitle={`${rows.length} active trainee${rows.length === 1 ? "" : "s"}`} actions={<MineToggle mine={mine} base="/mentor/trainees" />} />
      <TraineeTable rows={rows} total={n} />
    </div>
  );
}
