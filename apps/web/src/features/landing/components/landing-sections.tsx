import { BuiltOn } from "./built-on";
import { Closing } from "./closing";
import { FeatureBento } from "./feature-bento";
import { HiddenSwaps } from "./hidden-swaps";
import { WhoSees } from "./who-sees";

const CONTENT = "mx-auto w-full max-w-[1120px] px-4";

export function LandingSections() {
  return (
    <div className="flex w-full flex-col gap-28 pt-16 pb-24 sm:gap-40 sm:pt-24">
      <div className={CONTENT}>
        <HiddenSwaps />
      </div>
      <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6">
        <FeatureBento />
      </div>
      <div className={CONTENT}>
        <WhoSees />
      </div>
      <div className={CONTENT}>
        <BuiltOn />
      </div>
      <div className={CONTENT}>
        <Closing />
      </div>
    </div>
  );
}
