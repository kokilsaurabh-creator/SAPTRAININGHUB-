import { unstable_rethrow } from "next/navigation";

export type ActionResult = { error?: string; ok?: string };

/** Runs an action body and turns thrown errors into a message the client can show. */
export async function act(fn: () => Promise<void | string>): Promise<ActionResult> {
  try {
    const msg = await fn();
    return { ok: msg || "Saved" };
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : "Something went wrong" };
  }
}

export class UserError extends Error {}
