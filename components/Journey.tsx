import { Icon } from "./icons";

export type Stage = "not_started" | "learn" | "prove" | "done" | "locked";

const STEPS = [
  { key: "learn", label: "Learn", hint: "Videos & documents", icon: "play" },
  { key: "quiz", label: "Quizzes", hint: "Request & take", icon: "quiz" },
  { key: "present", label: "Present", hint: "Wed / Fri slot", icon: "present" },
  { key: "done", label: "Complete", hint: "Mentor signs off", icon: "flag" },
];

/** Horizontal stepper showing where a trainee is within one topic. */
export function TopicStepper({ stage }: { stage: Stage }) {
  const current = stage === "learn" ? 0 : stage === "prove" ? 1 : stage === "done" ? 4 : -1;
  return (
    <ol className="grid grid-cols-4 gap-2">
      {STEPS.map((s, i) => {
        const done = i < current || stage === "done";
        const active = i === current || (stage === "prove" && i === 2);
        return (
          <li key={s.key} className="relative">
            <div className={`h-1 rounded-full ${done ? "bg-emerald-500" : active ? "bg-indigo-500" : "bg-slate-200"}`} />
            <div className="mt-3 flex items-center gap-2">
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${done ? "bg-emerald-100 text-emerald-700" : active ? "bg-indigo-100 text-indigo-700" : "bg-slate-100 text-slate-400"}`}>
                <Icon name={done ? "check" : s.icon} className="h-3.5 w-3.5" strokeWidth={2.2} />
              </span>
              <div className="min-w-0">
                <div className={`truncate text-sm font-medium ${done || active ? "text-slate-900" : "text-slate-400"}`}>{s.label}</div>
                <div className="hidden truncate text-xs text-slate-500 sm:block">{s.hint}</div>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
