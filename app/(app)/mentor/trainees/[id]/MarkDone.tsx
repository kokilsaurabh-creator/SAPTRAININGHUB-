"use client";
import { useState, useTransition } from "react";
import { ConfirmDialog } from "@/components/forms";

export default function MarkDone({ action, topic }: { action: (fd: FormData) => Promise<{ error?: string }>; topic: string }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <button className="btn-success btn-sm" onClick={() => { setErr(null); setOpen(true); }}>Mark done</button>
      <ConfirmDialog
        open={open}
        title={`Mark ${topic} done?`}
        confirmLabel="Mark done"
        busy={pending}
        onCancel={() => setOpen(false)}
        onConfirm={() => start(async () => {
          const fd = new FormData();
          fd.set("note", note);
          const r = await action(fd);
          if (r.error) setErr(r.error); else setOpen(false);
        })}
        body={
          <div>
            <p className="mb-3">Do this after the presentation. Dependent topics unlock for the trainee.</p>
            <label className="label">Note for the trainee (optional)</label>
            <textarea className="input" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Good presentation; revise MRP types." />
            {err && <p className="mt-2 text-rose-600">{err}</p>}
          </div>
        }
      />
    </>
  );
}
