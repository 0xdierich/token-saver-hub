import type { Pack } from "../types/pack";
import { UnlockedView } from "./UnlockedView";

interface OpenPackHubProps {
  pack: Pack;
}

export function OpenPackHub({ pack }: OpenPackHubProps) {
  return (
    <section className="panel" aria-label="Install kit">
      <div className="body hub-body">
        <UnlockedView pack={pack} badgeLabel="Open Source · Free" />
      </div>
    </section>
  );
}
