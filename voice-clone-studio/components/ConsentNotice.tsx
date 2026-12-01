import { ShieldCheck } from "lucide-react";

/** Ethical-use reminder shown at the top of the studio. */
export default function ConsentNotice() {
  return (
    <aside
      className="flex gap-3 rounded-2xl border border-violet-500/25 bg-violet-500/[0.07] p-4 text-sm text-zinc-300"
      role="note"
      aria-label="Consent notice"
    >
      <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-violet-300" aria-hidden />
      <p>
        <strong className="font-semibold text-zinc-100">Only clone voices you have permission to use.</strong> Cloning
        someone&apos;s voice without their consent, or using it to impersonate, deceive or harass, may be illegal and
        violates provider terms. Label AI-generated audio clearly when you share it.
      </p>
    </aside>
  );
}
