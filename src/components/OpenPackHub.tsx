import type { Pack } from "../types/pack";
import { UnlockedView } from "./UnlockedView";

interface OpenPackHubProps {
  pack: Pack;
}

export function OpenPackHub({ pack }: OpenPackHubProps) {
  return (
    <section
      aria-label="Install kit"
      className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111113] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_24px_60px_-24px_rgba(0,0,0,0.88)] sm:p-6"
    >
      <UnlockedView pack={pack} badgeLabel="Open Source · Free" />
    </section>
  );
}
