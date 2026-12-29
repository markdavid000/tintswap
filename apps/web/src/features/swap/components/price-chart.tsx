"use client";

import { cn } from "cn";
import { type KeyboardEvent, type PointerEvent, useId } from "react";
import { ChainTokenIcon } from "@/components/shared/chain-token-icon";
import { Segmented } from "@/components/shared/segmented";
import { Button } from "@/components/ui/button";
import { CHART_RANGE_KEYS, type ChartRangeKey } from "@/config/chart";
import type { ChartReading, PriceChartData, usePriceChart } from "../hooks/use-price-chart";
import {
  CHART_HEIGHT,
  CHART_WIDTH,
  type ChartShape,
  formatPercent,
  nearestIndex,
} from "../lib/chart";
import { swapCopy } from "../copy";

const copy = swapCopy.chart;

const RANGE_OPTIONS = CHART_RANGE_KEYS.map((key) => ({
  value: key,
  label: copy.rangeNames[key],
  icon: key,
}));

function Direction({ down }: { down: boolean }) {
  return (
    <svg
      viewBox="0 0 10 10"
      aria-hidden
      className={cn("size-2.5", down ? "rotate-180 text-danger" : "text-success")}
    >
      <path d="M5 1.5L9 8H1z" fill="currentColor" />
    </svg>
  );
}

function Reading({ reading }: { reading: ChartReading }) {
  const down = reading.change.direction === "down";
  return (
    <div className="flex flex-col gap-1">
      <p className="text-[32px] leading-10 font-semibold tabular-nums">{reading.price}</p>
      <p className="flex h-5 items-center gap-1.5 text-sm text-muted-foreground tabular-nums">
        <Direction down={down} />
        {copy.change(reading.changeAmount, formatPercent(reading.change.percent))}
        {reading.time && <span className="text-faint-foreground">{reading.time}</span>}
      </p>
    </div>
  );
}

interface PlotProps {
  shape: ChartShape;
  active: number | null;
  down: boolean;
  valueText: string;
  onPoint: (index: number | null) => void;
}

function Plot({ shape, active, down, valueText, onPoint }: PlotProps) {
  const gradient = useId();
  const last = shape.xs.length - 1;
  const index = active ?? last;
  const x = shape.xs[index] ?? CHART_WIDTH;
  const y = shape.ys[index] ?? CHART_HEIGHT / 2;

  function move(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width === 0) return;
    onPoint(nearestIndex(shape.xs, ((event.clientX - box.left) / box.width) * CHART_WIDTH));
  }

  function key(event: KeyboardEvent<HTMLDivElement>) {
    const steps: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      PageDown: -10,
      PageUp: 10,
    };
    const step = steps[event.key];
    if (step !== undefined) {
      event.preventDefault();
      onPoint(Math.min(last, Math.max(0, index + step)));
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      onPoint(event.key === "Home" ? 0 : last);
    } else if (event.key === "Escape") {
      onPoint(null);
    }
  }

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={copy.explore}
      aria-valuemin={0}
      aria-valuemax={last}
      aria-valuenow={index}
      aria-valuetext={valueText}
      onPointerMove={move}
      onPointerDown={move}
      onPointerLeave={() => onPoint(null)}
      onKeyDown={key}
      onBlur={() => onPoint(null)}
      className={cn(
        "relative h-40 cursor-crosshair touch-none rounded-xl chart-dots outline-none focus-visible:ring-4 focus-visible:ring-accent/25",
        down ? "text-danger" : "text-success"
      )}
    >
      <svg
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        preserveAspectRatio="none"
        aria-hidden
        className="absolute inset-0 size-full animate-fade-in-soft overflow-visible"
      >
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="currentColor" stopOpacity="0.2" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={shape.area} fill={`url(#${gradient})`} />
        <path
          d={shape.line}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        {active !== null && (
          <rect
            x={x}
            y={-4}
            width={CHART_WIDTH - x + 4}
            height={CHART_HEIGHT + 8}
            className="fill-surface opacity-60"
          />
        )}
      </svg>
      {active !== null && (
        <span
          aria-hidden
          className="absolute inset-y-0 w-px bg-foreground/15"
          style={{ left: `${(x / CHART_WIDTH) * 100}%` }}
        />
      )}
      <span
        aria-hidden
        className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current ring-4 ring-current/20"
        style={{ left: `${(x / CHART_WIDTH) * 100}%`, top: `${(y / CHART_HEIGHT) * 100}%` }}
      />
    </div>
  );
}

function Body({
  data,
  name,
  range,
  onPoint,
}: {
  data: PriceChartData;
  name: string;
  range: ChartRangeKey;
  onPoint: (index: number | null) => void;
}) {
  if (data.status === "loading") {
    return (
      <div aria-busy className="flex flex-col gap-2">
        <span className="h-10 w-44 animate-pulse rounded-xl bg-surface-2" />
        <span className="h-5 w-32 animate-pulse rounded-lg bg-surface-2" />
        <span className="mt-1 h-40 animate-pulse rounded-xl bg-surface-2" />
      </div>
    );
  }
  if (data.status === "failed" || data.status === "empty") {
    return (
      <div className="flex h-[15.5rem] flex-col items-center justify-center gap-3 rounded-xl bg-surface-2 text-center">
        <p className="text-sm text-muted-foreground">
          {data.status === "failed" ? copy.failed : copy.empty}
        </p>
        {data.status === "failed" && (
          <Button variant="outline" onClick={data.retry}>
            {copy.retry}
          </Button>
        )}
      </div>
    );
  }
  const latest = data.readingAt(data.points.length - 1);
  const down = data.reading.change.direction === "down";
  return (
    <>
      <Reading reading={data.reading} />
      <p className="sr-only" aria-live="polite">
        {copy.summary(
          name,
          latest.change.direction === "up",
          formatPercent(latest.change.percent),
          copy.rangeNames[range]
        )}
      </p>
      <Plot
        shape={data.shape}
        active={data.active}
        down={down}
        valueText={copy.pointAt(data.reading.price, data.reading.time ?? copy.now)}
        onPoint={onPoint}
      />
    </>
  );
}

export function PriceChart({ chart }: { chart: ReturnType<typeof usePriceChart> }) {
  const { token } = chart;
  if (!token) return null;
  return (
    <section
      aria-label={copy.label(token.name)}
      className="flex flex-col gap-3 rounded-[24px] bg-surface p-5 shadow-card"
    >
      <div className="flex items-center gap-2">
        <ChainTokenIcon token={token} size={24} />
        <span className="text-base font-semibold text-muted-foreground">{token.symbol}</span>
      </div>
      <Body data={chart.data} name={token.name} range={chart.range} onPoint={chart.point} />
      <Segmented
        label={copy.ranges}
        value={chart.range}
        options={RANGE_OPTIONS}
        onChange={chart.setRange}
        className="self-start"
      />
    </section>
  );
}
