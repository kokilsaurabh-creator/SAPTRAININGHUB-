"use client";
import { useState } from "react";

const addDays = (iso: string, d: number) => {
  const t = new Date(iso + "T00:00:00Z");
  t.setUTCDate(t.getUTCDate() + d);
  return t.toISOString().slice(0, 10);
};

/** Programme start + planned end. Planned end is proposed as start + required days until edited by hand. */
export default function ProgramDatesInput({ start, planned, requiredDays }: { start?: string | null; planned?: string | null; requiredDays: number }) {
  const [s, setS] = useState(start ?? "");
  const [p, setP] = useState(planned ?? "");
  const [touched, setTouched] = useState(!!planned);
  const proposal = s ? addDays(s, requiredDays) : "";
  return (
    <>
      <div>
        <label className="label">Programme start</label>
        <input name="program_start_date" type="date" className="input" value={s}
          onChange={(e) => { setS(e.target.value); if (!touched) setP(e.target.value ? addDays(e.target.value, requiredDays) : ""); }} />
      </div>
      <div>
        <label className="label">Planned end</label>
        <input name="planned_end_date" type="date" className="input" value={p} onChange={(e) => { setP(e.target.value); setTouched(true); }} />
        {proposal && p !== proposal && (
          <button type="button" className="mt-1 text-xs text-indigo-600 hover:underline" onClick={() => { setP(proposal); setTouched(false); }}>
            Use proposed {proposal.split("-").reverse().join("-")} ({requiredDays} days)
          </button>
        )}
        {proposal && p === proposal && <p className="mt-1 text-xs text-slate-400">Start + {requiredDays} days of required topics</p>}
      </div>
    </>
  );
}
