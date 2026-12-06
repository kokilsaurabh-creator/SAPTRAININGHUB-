import { STAFF, requirePage } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
export default async function MentorPage() {
  const u = await requirePage(STAFF);
  return <PageHeader title={`Hello, ${u.name.split(" ")[0]}`} subtitle="Mentor overview" />;
}
