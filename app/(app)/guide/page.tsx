import Link from "next/link";
import { requirePage, isStaff } from "@/lib/auth";
import { Icon } from "@/components/icons";

export const metadata = { title: "Programme guide" };

const SECTIONS: { id: string; icon: string; title: string; body: React.ReactNode }[] = [
  {
    id: "about", icon: "compass", title: "About the programme",
    body: (
      <>
        <p>The Expound consultant training programme prepares you to work as an <b>SAP S/4HANA Cloud Public Edition</b> consultant in supply chain – Materials Management (MM) and Sales &amp; Distribution (SD).</p>
        <p>There are no batches. You start when you join and move through the topics at your own pace. Mentors clarify concepts, run doubt sessions and evaluate your work.</p>
      </>
    ),
  },
  {
    id: "journey", icon: "flag", title: "How each topic works",
    body: (
      <ol className="space-y-3">
        {[
          ["Start the topic", "Open it from your path and click Start topic. Your target days begin here."],
          ["Learn", "Watch every video and write a one-line takeaway after each one. Read the source documents and the quick reference."],
          ["Practise", "Repeat each step in the SAP tenant and keep your own notes. Practice is what turns knowledge into skill."],
          ["Finish Learn", "When all videos are marked done, click Finish Learn. The Prove section opens."],
          ["Quizzes", "Request each quiz. Your mentor unlocks it and you take it in one sitting."],
          ["Present", "Present the topic in the next Wednesday or Friday slot. A senior plays the client."],
          ["Complete", "Your mentor marks the topic done. Topics that depend on it unlock on your path."],
        ].map(([t, d], i) => (
          <li key={t} className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">{i + 1}</span>
            <div><b className="text-slate-900">{t}.</b> {d}</div>
          </li>
        ))}
      </ol>
    ),
  },
  {
    id: "quizzes", icon: "quiz", title: "Quizzes",
    body: (
      <ul className="list-disc space-y-2 pl-5">
        <li>Every paper is drawn fresh for you from a larger, reviewed question bank – no two trainees get the same paper.</li>
        <li>Answer on your own. Do <b>not</b> use AI tools, internet search or other people for answers. Quizzes exist to show you what you have really understood.</li>
        <li>One question per screen. Your answers save automatically and you can move back and forth before submitting.</li>
        <li>Some quizzes are timed. The timer keeps running if you close the page and the quiz submits itself at zero.</li>
        <li>Some questions ask <i>Why?</i> – give a short reason in your own words. Reasons earn marks.</li>
        <li>Your mentor reviews every paper before releasing the score. Correct answers are discussed in the doubt session after your final attempt.</li>
        <li>Need another attempt? Request a retake; your mentor unlocks it after going over the gaps with you.</li>
      </ul>
    ),
  },
  {
    id: "present", icon: "present", title: "Presentations",
    body: <p>Slots run every Wednesday and Friday. Present the topic as you would to a client: the business need, how SAP handles it and a live walk-through in the tenant. A senior plays the client and asks questions. Your mentor marks the topic complete afterwards.</p>,
  },
  {
    id: "pace", icon: "clock", title: "Pace and targets",
    body: <p>Each topic has target days for Learn and for Prove. They are a guide, not a deadline – but if you are running past them, talk to your mentor early. Small, steady daily progress works better than long catch-up sessions.</p>,
  },
  {
    id: "help", icon: "user", title: "Getting help",
    body: <p>Your mentor is your first contact for doubts, access to material or the SAP tenant, and password resets. Bring questions to the doubt sessions – there are no silly questions in training.</p>,
  },
];

export default async function GuidePage() {
  const u = await requirePage();
  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-8 rounded-2xl bg-ink-950 p-6 text-white sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-400">Programme guide</p>
        <h1 className="mt-2 text-2xl font-semibold text-white sm:text-3xl">How the <span className="text-sky-400">SAP</span> Training Hub works</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300">Everything you need to know to move through the programme on your own – what to do, in what order, and how you are evaluated.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {SECTIONS.map((s) => <a key={s.id} href={`#${s.id}`} className="rounded-full border border-white/15 px-3 py-1 text-xs text-slate-300 hover:bg-white/5">{s.title}</a>)}
        </div>
      </div>
      <div className="space-y-4">
        {SECTIONS.map((s) => (
          <section key={s.id} id={s.id} className="card scroll-mt-24 p-5 sm:p-6">
            <div className="mb-3 flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600"><Icon name={s.icon} className="h-4.5 w-4.5" /></span>
              <h2>{s.title}</h2>
            </div>
            <div className="space-y-3 text-sm leading-relaxed text-slate-600">{s.body}</div>
          </section>
        ))}
      </div>
      <div className="mt-8 text-center">
        <Link href={isStaff(u) ? "/mentor" : "/learn"} className="btn-primary">{isStaff(u) ? "Back to overview" : "Go to my journey"} <Icon name="arrow" className="h-4 w-4" /></Link>
      </div>
    </div>
  );
}
