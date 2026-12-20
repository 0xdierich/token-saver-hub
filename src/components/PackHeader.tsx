import type { Pack } from "../types/pack";

interface PackHeaderProps {
  pack: Pack;
}

export function PackHeader({ pack }: PackHeaderProps) {
  return (
    <header className="flex flex-col items-center text-center">
      <div className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 font-mono text-[11px] text-zinc-400">
        <span className="text-zinc-300">{pack.slug}</span>
        <span className="text-zinc-600">·</span>
        <span>Dec 2026</span>
      </div>

      <h1 className="mt-3.5 text-3xl font-semibold tracking-tight text-white">
        {pack.title}
      </h1>

      <p className="mt-2 max-w-[440px] text-sm leading-relaxed text-zinc-400">
        {pack.subtitle}
      </p>
    </header>
  );
}
