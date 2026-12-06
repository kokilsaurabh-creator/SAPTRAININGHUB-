/* eslint-disable @next/next/no-img-element */
export const APP_NAME = "SAP Training Hub";
export const COMPANY = "Expound Technivo";

/** Brand lock-up: Expound logo + product name with SAP highlighted. Replace /public/brand/expound-logo.svg with the official logo. */
export function Logo({ dark = false, size = "md" }: { dark?: boolean; size?: "md" | "lg" }) {
  const lg = size === "lg";
  return (
    <div className="flex items-center gap-3">
      <img src="/brand/expound-logo.svg" alt="Expound Technivo" className={`${lg ? "h-11 w-11" : "h-9 w-9"} rounded-lg object-contain ${dark ? "ring-1 ring-slate-200" : ""}`} />
      <div className="leading-tight">
        <div className={`${lg ? "text-lg" : "text-[15px]"} font-semibold tracking-tight ${dark ? "text-slate-900" : "text-white"}`}>
          <span className={dark ? "text-sky-600" : "text-sky-400"}>SAP</span> Training Hub
        </div>
        <div className={`text-xs ${dark ? "text-slate-500" : "text-slate-400"}`}>{COMPANY}</div>
      </div>
    </div>
  );
}
