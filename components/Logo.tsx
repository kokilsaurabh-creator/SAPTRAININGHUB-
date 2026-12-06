/* eslint-disable @next/next/no-img-element */
export const APP_NAME = "SAP Training Hub";
export const COMPANY = "Expound Technivo";

/**
 * Brand lock-up. On dark backgrounds: Expound mark on a white tile + product name.
 * On light backgrounds (dark = true): full Expound Technivo logo + product name.
 */
export function Logo({ dark = false, size = "md" }: { dark?: boolean; size?: "md" | "lg" }) {
  const lg = size === "lg";
  if (dark) {
    return (
      <div className="flex items-center gap-3">
        <img src="/brand/expound-logo.png" alt="Expound Technivo" className={`${lg ? "h-11" : "h-9"} w-auto object-contain`} />
        <span className="h-8 w-px bg-slate-200" />
        <div className={`${lg ? "text-lg" : "text-[15px]"} font-semibold tracking-tight text-slate-900`}>
          <span className="text-sky-600">SAP</span> Training Hub
        </div>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3">
      <img src="/brand/expound-mark.png" alt="Expound Technivo" className={`${lg ? "h-11 w-11" : "h-9 w-9"} rounded-lg bg-white object-contain p-0.5`} />
      <div className="leading-tight">
        <div className={`${lg ? "text-lg" : "text-[15px]"} font-semibold tracking-tight text-white`}>
          <span className="text-sky-400">SAP</span> Training Hub
        </div>
        <div className="text-xs text-slate-400">{COMPANY}</div>
      </div>
    </div>
  );
}
