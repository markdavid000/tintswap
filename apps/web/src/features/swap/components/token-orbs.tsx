import { TokenIcon } from "@/components/shared/token-icon";
import { findToken } from "@/config/tokens";
import { swapCopy } from "../copy";

interface Orb {
  token: string;
  left: number;
  top: number;
  size: number;
  float: number;
}

const ORBS: readonly Orb[] = [
  { token: "BTC", left: 9, top: 22, size: 64, float: 6.2 },
  { token: "XAU", left: 19, top: 48, size: 56, float: 7.1 },
  { token: "ETH", left: 6, top: 66, size: 52, float: 5.6 },
  { token: "TSLA", left: 22, top: 12, size: 44, float: 6.8 },
  { token: "SOL", left: 15, top: 82, size: 46, float: 7.6 },
  { token: "EUR", left: 27, top: 72, size: 40, float: 6.4 },
  { token: "BNB", left: 88, top: 18, size: 60, float: 6.6 },
  { token: "VOO", left: 78, top: 36, size: 48, float: 7.3 },
  { token: "XAG", left: 92, top: 50, size: 52, float: 5.9 },
  { token: "DOGE", left: 80, top: 68, size: 44, float: 6.9 },
  { token: "QQQ", left: 90, top: 82, size: 50, float: 7.8 },
  { token: "XRP", left: 73, top: 10, size: 40, float: 6.1 },
];

export function TokenOrbs({ onPick }: { onPick: (token: string) => void }) {
  return (
    <div
      role="group"
      aria-label={swapCopy.orbsLabel}
      className="pointer-events-none absolute inset-0 -z-10 hidden lg:block"
    >
      {ORBS.map((orb, index) => {
        const token = findToken(orb.token);
        if (!token) return null;
        return (
          <div
            key={orb.token}
            className="absolute animate-orb-in"
            style={{
              left: `${orb.left}%`,
              top: `${orb.top}%`,
              animationDelay: `${640 + index * 45}ms`,
              ["--orb-from-x" as string]: `${(50 - orb.left) * 9}px`,
              ["--orb-from-y" as string]: `${(40 - orb.top) * 5}px`,
            }}
          >
            <div
              className="animate-orb-float"
              style={{ animationDuration: `${orb.float}s`, animationDelay: `${index * -0.7}s` }}
            >
              <button
                type="button"
                aria-label={swapCopy.orbLabel(token.name)}
                onClick={() => onPick(token.key)}
                className="group/orb pointer-events-auto relative block cursor-pointer rounded-full transition-transform duration-500 ease-(--ease-out-soft) outline-none hover:scale-110 focus-visible:scale-110 focus-visible:ring-4 focus-visible:ring-accent/30"
              >
                <TokenIcon
                  token={token}
                  size={orb.size}
                  className="opacity-70 transition-opacity duration-500 group-hover/orb:opacity-100 group-focus-visible/orb:opacity-100"
                />
                <span
                  aria-hidden
                  className="absolute inset-0 rounded-full bg-lilac/40 ring-1 ring-white/60 backdrop-blur-[5px] transition-opacity duration-500 ease-(--ease-out-soft) group-hover/orb:opacity-0 group-focus-visible/orb:opacity-0"
                />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
