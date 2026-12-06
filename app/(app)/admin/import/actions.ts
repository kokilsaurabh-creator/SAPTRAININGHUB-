"use server";
import { ADMIN, requireAction } from "@/lib/auth";
import { commitImport, MAX_BYTES, parseAndCheck, type Report } from "@/lib/import";
import { refresh } from "@/lib/revalidate";

type Out = { report?: Report; error?: string; imported?: boolean };

async function readFile(fd: FormData) {
  const f = fd.get("file");
  if (!(f instanceof File) || f.size === 0) throw new Error("Choose the question bank file (.xlsx).");
  if (f.size > MAX_BYTES) throw new Error("File is larger than 5 MB.");
  if (!f.name.toLowerCase().endsWith(".xlsx")) throw new Error("Upload an .xlsx file.");
  return Buffer.from(await f.arrayBuffer());
}

export async function checkImport(fd: FormData): Promise<Out> {
  try {
    await requireAction(ADMIN);
    const { report } = await parseAndCheck(await readFile(fd));
    return { report };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Check failed." };
  }
}

export async function runImport(fd: FormData): Promise<Out> {
  try {
    const u = await requireAction(ADMIN);
    const { report, rows } = await parseAndCheck(await readFile(fd));
    if (report.errors.length) return { report, error: "Fix the errors first. Nothing was imported." };
    await commitImport(rows, u.id, report);
    refresh();
    return { report, imported: true };
  } catch (e) {
    return { error: e instanceof Error ? `Import failed: ${e.message}` : "Import failed." };
  }
}
