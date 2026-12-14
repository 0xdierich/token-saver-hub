import type { Pack } from "../types/pack";

interface PackHeaderProps {
  pack: Pack;
}

export function PackHeader({ pack }: PackHeaderProps) {
  const testCount = pack.testCount ?? 14;

  const specs = [
    { label: "GUARD", value: "EXIT 2 >200L" },
    { label: "LOG CAP", value: "<=60 LINES" },
    { label: "COMMANDS", value: "5 SLASH CMDS" },
    { label: "SELF-TEST", value: `${testCount}/${testCount} PASS` }
  ];

  return (
    <header className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 rounded border border-[#1F1F23] bg-[#111114] px-2.5 py-1 font-mono text-[11px] text-zinc-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          <span>kit/{pack.slug}</span>
          <span className="text-zinc-600">//</span>
          <span className="text-zinc-500">REV 2026.12</span>
        </div>

        <span className="font-mono text-[10px] tracking-wider text-zinc-500 uppercase">
          ZERO DEPS · NODE ESM · CLIENT-ONLY
        </span>
      </div>

      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
          {pack.title}
        </h1>

        <p className="text-sm leading-relaxed text-zinc-400 sm:text-[15px]">
          {pack.subtitle}
        </p>
      </div>

      <dl className="grid grid-cols-2 divide-x divide-y divide-[#1F1F23] overflow-hidden rounded-md border border-[#1F1F23] bg-[#0D0D10] sm:grid-cols-4 sm:divide-y-0">
        {specs.map((item) => (
          <div key={item.label} className="px-3 py-2 font-mono">
            <dt className="text-[10px] tracking-wider text-zinc-500 uppercase">
              {item.label}
            </dt>
            <dd className="mt-0.5 text-xs font-medium text-zinc-200 tabular-nums">
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
    </header>
  );
}
