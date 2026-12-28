import { TokenIcon } from "@/components/shared/token-icon";
import { type AppToken, findToken } from "@/config/tokens";
import { swapCopy } from "../copy";

interface Orb {
  token: string;
  amount: string;
  left: number;
  top: number;
  size: number;
  float: number;
}

const ORBS: readonly Orb[] = [
  { token: "BTC", amount: "0.4821", left: 8, top: 22, size: 52, float: 6.2 },
  { token: "XAU", amount: "2.5", left: 18, top: 47, size: 46, float: 7.1 },
  { token: "ETH", amount: "3.12", left: 5, top: 66, size: 44, float: 5.6 },
  { token: "TSLA", amount: "14", left: 21, top: 10, size: 38, float: 6.8 },
  { token: "SOL", amount: "86.4", left: 14, top: 82, size: 40, float: 7.6 },
  { token: "EUR", amount: "1,250", left: 25, top: 70, size: 36, float: 6.4 },
  { token: "BNB", amount: "9.75", left: 84, top: 18, size: 50, float: 6.6 },
  { token: "VOO", amount: "6", left: 76, top: 36, size: 40, float: 7.3 },
  { token: "XAG", amount: "120", left: 88, top: 50, size: 44, float: 5.9 },
  { token: "DOGE", amount: "15,000", left: 77, top: 68, size: 38, float: 6.9 },
  { token: "QQQ", amount: "8", left: 87, top: 82, size: 42, float: 7.8 },
  { token: "XRP", amount: "2,400", left: 71, top: 9, size: 36, float: 6.1 },
];

function Chip({ token, amount, size }: { token: AppToken; amount: string; size: number }) {
  return (
    <span className="flex items-center gap-2.5 rounded-full bg-surface py-1.5 pr-4 pl-1.5 shadow-float">
      <TokenIcon token={token} size={size} className="shadow-none ring-0" />
      <span className="flex flex-col items-start leading-tight whitespace-nowrap">
        <span className="text-sm font-semibold">{token.name}</span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {swapCopy.orbAmount(amount, token.symbol)}
        </span>
      </span>
    </span>
  );
}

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
                className="group/orb pointer-events-auto relative block cursor-pointer rounded-full outline-none focus-visible:ring-4 focus-visible:ring-accent/30"
              >
                <span
                  aria-hidden
                  className="block scale-90 opacity-0 transition-[opacity,scale] duration-500 ease-(--ease-out-soft) group-hover/orb:scale-100 group-hover/orb:opacity-100 group-focus-visible/orb:scale-100 group-focus-visible/orb:opacity-100"
                >
                  <Chip token={token} amount={orb.amount} size={orb.size} />
                </span>
                <span
                  aria-hidden
                  className="absolute inset-0 blur-[14px] saturate-150 transition-opacity duration-500 ease-(--ease-out-soft) group-hover/orb:opacity-0 group-focus-visible/orb:opacity-0"
                >
                  <Chip token={token} amount={orb.amount} size={orb.size} />
                </span>
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
