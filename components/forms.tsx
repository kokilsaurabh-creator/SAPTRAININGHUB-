"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";

export function SubmitButton({ children, className = "btn-primary", pendingText }: { children: React.ReactNode; className?: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button className={className} disabled={pending}>
      {pending ? pendingText ?? "Saving…" : children}
    </button>
  );
}

export function ConfirmDialog({
  open, title, body, confirmLabel = "Confirm", tone = "primary", onConfirm, onCancel, busy,
}: {
  open: boolean; title: string; body?: React.ReactNode; confirmLabel?: string; tone?: "primary" | "danger";
  onConfirm: () => void; onCancel: () => void; busy?: boolean;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
      <div className="card w-full max-w-md p-6 shadow-xl">
        <h2>{title}</h2>
        {body && <div className="mt-2 text-sm text-slate-600">{body}</div>}
        <div className="mt-6 flex justify-end gap-2">
          <button className="btn-secondary" onClick={onCancel} disabled={busy}>Cancel</button>
          <button ref={ref} className={tone === "danger" ? "btn bg-rose-600 text-white hover:bg-rose-700" : "btn-primary"} onClick={onConfirm} disabled={busy}>
            {busy ? "Please wait…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/** A button that runs a server action after a custom confirm dialog. */
export function ConfirmAction({
  action, label, title, body, confirmLabel, className = "btn-secondary btn-sm", tone,
}: {
  action: () => Promise<unknown>; label: React.ReactNode; title: string; body?: React.ReactNode; confirmLabel?: string; className?: string; tone?: "primary" | "danger";
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <button type="button" className={className} onClick={() => { setErr(null); setOpen(true); }}>{label}</button>
      <ConfirmDialog
        open={open}
        title={title}
        body={<>{body}{err && <p className="mt-2 text-rose-600">{err}</p>}</>}
        confirmLabel={confirmLabel}
        tone={tone}
        busy={pending}
        onCancel={() => setOpen(false)}
        onConfirm={() =>
          start(async () => {
            try { const r = (await action()) as { error?: string } | undefined; if (r?.error) setErr(r.error); else setOpen(false); } catch (e) { setErr((e as Error).message); }
          })
        }
      />
    </>
  );
}

/** Small button that runs a server action with pending state and inline error. */
export function ActionButton({ action, children, className = "btn-secondary btn-sm", pendingText }: { action: () => Promise<unknown>; children: React.ReactNode; className?: string; pendingText?: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col items-start">
      <button type="button" className={className} disabled={pending} onClick={() => start(async () => { setErr(null); try { const r = (await action()) as { error?: string } | undefined; if (r?.error) setErr(r.error); } catch (e) { setErr((e as Error).message); } })}>
        {pending ? pendingText ?? "…" : children}
      </button>
      {err && <span className="mt-1 text-xs text-rose-600">{err}</span>}
    </span>
  );
}

/** Form wired to a server action returning ActionResult; shows error/ok message. */
export function ActionForm({
  action, children, className, resetOnOk, onOk,
}: {
  action: (fd: FormData) => Promise<{ error?: string; ok?: string }>; children: React.ReactNode; className?: string; resetOnOk?: boolean; onOk?: () => void;
}) {
  const [msg, setMsg] = useState<{ error?: string; ok?: string } | null>(null);
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={ref}
      className={className}
      action={async (fd) => {
        setMsg(null);
        const r = await action(fd);
        setMsg(r);
        if (!r.error) { if (resetOnOk) ref.current?.reset(); onOk?.(); }
      }}
    >
      {children}
      {msg?.error && <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{msg.error}</p>}
      {msg?.ok && !msg.error && <p className="mt-3 text-sm text-emerald-700">{msg.ok}</p>}
    </form>
  );
}
