import { howItWorksCopy } from "../copy";

const box = "fill-surface stroke-border";
const title = "fill-foreground font-heading text-[16px] font-semibold";
const note = "fill-muted-foreground text-[13px]";
const line = "stroke-faint-foreground";

function ArrowDown({ x, y1, y2 }: { x: number; y1: number; y2: number }) {
  return (
    <g className={line} strokeWidth="1.5" fill="none" strokeLinecap="round">
      <path d={`M${x} ${y1}V${y2}`} strokeDasharray="4 4" />
      <path d={`M${x - 5} ${y2 - 6}L${x} ${y2}L${x + 5} ${y2 - 6}`} />
    </g>
  );
}

function Leg({ x, y, token, detail }: { x: number; y: number; token: string; detail: string }) {
  return (
    <g>
      <rect x={x} y={y} width={148} height={56} rx={16} className={box} />
      <text x={x + 74} y={y + 25} textAnchor="middle" className={title}>
        {token}
      </text>
      <text x={x + 74} y={y + 44} textAnchor="middle" className={note}>
        {detail}
      </text>
    </g>
  );
}

export function SwapLegsDiagram() {
  const copy = howItWorksCopy.swapDiagram;
  const columns = [
    { x: 24, token: copy.legA },
    { x: 188, token: copy.legB },
  ];
  return (
    <figure className="flex flex-col items-center gap-3">
      <svg
        viewBox="0 0 360 330"
        role="img"
        aria-labelledby="swap-legs-title"
        className="h-auto w-full max-w-[380px]"
      >
        <title id="swap-legs-title">{copy.title}</title>
        <text x={180} y={16} textAnchor="middle" className={note}>
          {copy.inTitle}
        </text>
        {columns.map((column) => (
          <g key={column.token}>
            <Leg x={column.x} y={28} token={column.token} detail={copy.hidden} />
            <ArrowDown x={column.x + 74} y1={88} y2={124} />
            <ArrowDown x={column.x + 74} y1={206} y2={242} />
            <Leg x={column.x} y={246} token={column.token} detail={copy.hidden} />
          </g>
        ))}
        <rect x={60} y={128} width={240} height={74} rx={22} className="fill-accent" />
        <text
          x={180}
          y={160}
          textAnchor="middle"
          className="fill-accent-foreground font-heading text-[18px] font-semibold"
        >
          {copy.pool}
        </text>
        <text
          x={180}
          y={182}
          textAnchor="middle"
          className="fill-accent-foreground text-[13px] opacity-70"
        >
          {copy.poolNote}
        </text>
        <text x={180} y={324} textAnchor="middle" className={note}>
          {copy.outTitle}
        </text>
      </svg>
      <figcaption className="text-[15px] text-muted-foreground sm:text-base">
        {copy.caption}
      </figcaption>
    </figure>
  );
}
