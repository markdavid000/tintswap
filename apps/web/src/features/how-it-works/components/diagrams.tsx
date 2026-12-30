import { howItWorksCopy } from "../copy";

const box = "fill-surface-2 stroke-border";
const title = "fill-foreground font-heading text-[15px] font-semibold";
const note = "fill-muted-foreground text-[12px]";
const line = "stroke-faint-foreground";

function Arrow({ x1, x2, y }: { x1: number; x2: number; y: number }) {
  return (
    <g className={line} strokeWidth="1.5" fill="none" strokeLinecap="round">
      <path d={`M${x1} ${y}H${x2}`} strokeDasharray="4 4" />
      <path d={`M${x2 - 6} ${y - 5}L${x2} ${y}L${x2 - 6} ${y + 5}`} />
    </g>
  );
}

export function AmountJourneyDiagram() {
  const copy = howItWorksCopy.diagram;
  const nodes = [
    { x: 16, label: copy.browser, detail: copy.browserNote },
    { x: 240, label: copy.chain, detail: copy.chainNote },
    { x: 464, label: copy.kms, detail: copy.kmsNote },
  ];
  return (
    <figure className="flex flex-col gap-3">
      <svg
        viewBox="0 0 680 230"
        role="img"
        aria-labelledby="amount-journey-title"
        className="h-auto w-full"
      >
        <title id="amount-journey-title">{copy.title}</title>
        {nodes.map((node) => (
          <g key={node.label}>
            <rect x={node.x} y={24} width={200} height={76} rx={18} className={box} />
            <text x={node.x + 100} y={56} textAnchor="middle" className={title}>
              {node.label}
            </text>
            <text x={node.x + 100} y={78} textAnchor="middle" className={note}>
              {node.detail}
            </text>
          </g>
        ))}
        <Arrow x1={220} x2={236} y={62} />
        <Arrow x1={444} x2={460} y={62} />
        <path
          d="M340 104V150"
          className={line}
          strokeWidth="1.5"
          strokeDasharray="4 4"
          fill="none"
        />
        <path
          d="M564 104V150"
          className={line}
          strokeWidth="1.5"
          strokeDasharray="4 4"
          fill="none"
        />
        <rect x={216} y={150} width={248} height={60} rx={16} className="fill-hidden-soft" />
        <text x={340} y={174} textAnchor="middle" className={note}>
          {copy.observer}
        </text>
        <text
          x={340}
          y={196}
          textAnchor="middle"
          className="fill-foreground font-mono text-[14px] font-semibold"
        >
          {copy.observerValue}
        </text>
        <rect x={478} y={150} width={172} height={60} rx={16} className="fill-success-soft" />
        <text x={564} y={174} textAnchor="middle" className={note}>
          {copy.you}
        </text>
        <text x={564} y={196} textAnchor="middle" className="fill-success text-[14px] font-bold">
          {copy.youValue}
        </text>
      </svg>
      <figcaption className="text-sm text-muted-foreground">{copy.caption}</figcaption>
    </figure>
  );
}

export function SwapLegsDiagram() {
  const copy = howItWorksCopy.swapDiagram;
  const legs = [
    { y: 40, token: copy.legA },
    { y: 120, token: copy.legB },
  ];
  return (
    <figure className="flex flex-col gap-3">
      <svg
        viewBox="0 0 680 210"
        role="img"
        aria-labelledby="swap-legs-title"
        className="h-auto w-full"
      >
        <title id="swap-legs-title">{copy.title}</title>
        <text x={90} y={22} textAnchor="middle" className={note}>
          {copy.inTitle}
        </text>
        <text x={590} y={22} textAnchor="middle" className={note}>
          {copy.outTitle}
        </text>
        {legs.map((leg) => (
          <g key={leg.token}>
            <rect x={16} y={leg.y} width={148} height={52} rx={16} className={box} />
            <text x={90} y={leg.y + 24} textAnchor="middle" className={title}>
              {leg.token}
            </text>
            <text x={90} y={leg.y + 41} textAnchor="middle" className={note}>
              {copy.hidden}
            </text>
            <Arrow x1={168} x2={250} y={leg.y + 26} />
            <rect x={516} y={leg.y} width={148} height={52} rx={16} className={box} />
            <text x={590} y={leg.y + 24} textAnchor="middle" className={title}>
              {leg.token}
            </text>
            <text x={590} y={leg.y + 41} textAnchor="middle" className={note}>
              {copy.hidden}
            </text>
            <Arrow x1={430} x2={512} y={leg.y + 26} />
          </g>
        ))}
        <rect x={254} y={40} width={172} height={132} rx={22} className="fill-accent" />
        <text
          x={340}
          y={100}
          textAnchor="middle"
          className="fill-accent-foreground font-heading text-[18px] font-semibold"
        >
          {copy.pool}
        </text>
        <text
          x={340}
          y={122}
          textAnchor="middle"
          className="fill-accent-foreground text-[12px] opacity-70"
        >
          {copy.poolNote}
        </text>
      </svg>
      <figcaption className="text-sm text-muted-foreground">{copy.caption}</figcaption>
    </figure>
  );
}
