import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { marked } from "marked";

export const GUIDES = {
  trainee: { file: "trainee.md", title: "Trainee Guide" },
  mentor: { file: "mentor.md", title: "Mentor Guide" },
  admin: { file: "admin.md", title: "Admin Guide" },
} as const;
export type GuideKey = keyof typeof GUIDES;

export function guidesFor(role: string): GuideKey[] {
  if (role === "admin") return ["mentor", "admin"];
  if (role === "mentor") return ["mentor"];
  return ["trainee"];
}

const slug = (s: string) => s.toLowerCase().replace(/<[^>]+>/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Reads /content/guide/<file>.md (editable without code) and renders it to HTML with heading anchors. */
export async function loadGuide(key: GuideKey) {
  const md = await readFile(path.join(process.cwd(), "content", "guide", GUIDES[key].file), "utf8");
  const toc: { id: string; text: string }[] = [];
  let html = await marked.parse(md, { gfm: true });
  html = html.replace(/<h2>(.*?)<\/h2>/g, (_m, inner: string) => {
    const id = `${key}-${slug(inner)}`;
    toc.push({ id, text: inner.replace(/<[^>]+>/g, "") });
    return `<h2 id="${id}">${inner}</h2>`;
  });
  return { key, title: GUIDES[key].title, html, toc };
}
