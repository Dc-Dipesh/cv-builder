import { formatMoney, type MonthlyTotals } from '@europass/shared';
import { ChartNoAxesColumn, Table as TableIcon } from 'lucide-react';
import { useState } from 'react';
import { Panel } from '@/components/layout/panel';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useElementWidth } from '@/hooks/use-element-width';
import { formatMonth } from '@/utils/dates';
import { niceTicks } from './chart-scale';

const SERIES = [
  { key: 'collectedMinor', label: 'Collected', color: 'var(--chart-collected)' },
  { key: 'chargedMinor', label: 'Charged', color: 'var(--chart-charged)' },
] as const;

const HEIGHT = 260;
const MARGIN = { top: 12, right: 4, bottom: 28, left: 72 };
const MAX_BAR = 24;
const BAR_GAP = 2;

const axisLabel = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

interface MonthlyChartProps {
  months: MonthlyTotals[] | undefined;
  currency?: string;
  description?: string;
}

export function MonthlyChart({ months, currency = 'NPR', description }: MonthlyChartProps) {
  const [isTable, setIsTable] = useState(false);
  return (
    <Panel
      heading="Collected and charged by month"
      description={description ?? `Amounts in ${currency}`}
      actions={
        <Button variant="outline" size="sm" onClick={() => setIsTable((value) => !value)}>
          {isTable ? <ChartNoAxesColumn aria-hidden /> : <TableIcon aria-hidden />}
          {isTable ? 'Show chart' : 'Show table'}
        </Button>
      }
      flush
    >
      {!months ? (
        <Skeleton className="mx-5 mb-5 h-64" />
      ) : isTable ? (
        <MonthlyTable months={months} />
      ) : (
        <Columns months={months} />
      )}
    </Panel>
  );
}

function Columns({ months }: { months: MonthlyTotals[] }) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const ticks = niceTicks(
    Math.max(...months.map((month) => Math.max(month.chargedMinor, month.collectedMinor)), 0),
  );
  const top = ticks.at(-1) || 1;
  const plotWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const band = plotWidth / Math.max(1, months.length);
  const bar = Math.min(MAX_BAR, (band * 0.64 - BAR_GAP) / 2);
  const y = (value: number) => MARGIN.top + plotHeight * (1 - value / top);
  // Month names need about 64px. When there is less room, only every second or third is written.
  const labelEvery = Math.max(1, Math.ceil(64 / Math.max(band, 1)));
  const hovered = active === null ? undefined : months[active];

  return (
    <div className="px-5 pb-5">
      <ul className="mb-2 flex gap-5 text-sm">
        {SERIES.map(({ key, label, color }) => (
          <li key={key} className="flex items-center gap-2">
            <span aria-hidden className="size-2.5 rounded-[2px]" style={{ background: color }} />
            {label}
          </li>
        ))}
      </ul>
      <div ref={ref} className="relative" onPointerLeave={() => setActive(null)}>
        {width > 0 && (
          <svg
            width={width}
            height={HEIGHT}
            role="img"
            aria-label={`Column chart of money collected and charged in ${months.length} months. Use “Show table” for the figures.`}
            className="block"
          >
            {ticks.map((tick) => (
              <g key={tick}>
                <line
                  x1={MARGIN.left}
                  x2={width - MARGIN.right}
                  y1={y(tick)}
                  y2={y(tick)}
                  stroke={tick === 0 ? 'var(--line-strong)' : 'var(--line)'}
                  strokeWidth={1}
                  shapeRendering="crispEdges"
                />
                <text
                  x={MARGIN.left - 10}
                  y={y(tick)}
                  dy="0.32em"
                  textAnchor="end"
                  className="fill-muted-foreground text-xs tabular-nums"
                >
                  {axisLabel.format(tick / 100)}
                </text>
              </g>
            ))}
            {months.map((month, index) => {
              const center = MARGIN.left + band * (index + 0.5);
              return (
                <g key={month.month}>
                  {active === index && (
                    <rect
                      x={center - band / 2}
                      y={MARGIN.top}
                      width={band}
                      height={plotHeight}
                      fill="var(--blue-wash)"
                      opacity={0.6}
                    />
                  )}
                  {SERIES.map(({ key, color }, position) => (
                    <path
                      key={key}
                      d={column(
                        position === 0 ? center - BAR_GAP / 2 - bar : center + BAR_GAP / 2,
                        y(month[key]),
                        bar,
                        y(0),
                      )}
                      fill={color}
                    />
                  ))}
                  {index % labelEvery === 0 && (
                    <text
                      x={center}
                      y={HEIGHT - 8}
                      textAnchor="middle"
                      className="fill-muted-foreground text-xs"
                    >
                      {formatMonth(month.month)}
                    </text>
                  )}
                  {/* The whole band reacts, because the bars alone are too thin to hit. */}
                  <rect
                    x={center - band / 2}
                    y={0}
                    width={band}
                    height={HEIGHT}
                    fill="transparent"
                    onPointerEnter={() => setActive(index)}
                    onPointerDown={() => setActive(index)}
                  />
                </g>
              );
            })}
          </svg>
        )}
        {hovered && active !== null && (
          <div
            role="status"
            className="pointer-events-none absolute top-0 z-10 w-52 rounded-md border bg-popover px-3 py-2 text-sm shadow-md"
            style={{
              left: Math.min(
                Math.max(0, MARGIN.left + band * (active + 0.5) - 104),
                Math.max(0, width - 208),
              ),
            }}
          >
            <p className="mb-1 font-medium">{formatMonth(hovered.month)}</p>
            {SERIES.map(({ key, label, color }) => (
              <p key={key} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <span aria-hidden className="size-2.5 rounded-[2px]" style={{ background: color }} />
                  {label}
                </span>
                <span className="tabular-nums">{formatMoney(hovered[key])}</span>
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** A column with rounded top corners that stands squarely on the baseline. */
function column(x: number, top: number, width: number, base: number): string {
  const height = base - top;
  if (height <= 0 || width <= 0) return '';
  const radius = Math.min(4, width / 2, height);
  return [
    `M${x},${base}`,
    `V${top + radius}`,
    `Q${x},${top} ${x + radius},${top}`,
    `H${x + width - radius}`,
    `Q${x + width},${top} ${x + width},${top + radius}`,
    `V${base}Z`,
  ].join('');
}

function MonthlyTable({ months }: { months: MonthlyTotals[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="pl-5">Month</TableHead>
          <TableHead className="text-right">CVs charged</TableHead>
          <TableHead className="text-right">Charged</TableHead>
          <TableHead className="hidden text-right sm:table-cell">Payments</TableHead>
          <TableHead className="pr-5 text-right">Collected</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {months.toReversed().map((month) => (
          <TableRow key={month.month} className="tabular-nums">
            <TableCell className="pl-5">{formatMonth(month.month)}</TableCell>
            <TableCell className="text-right">{month.chargeCount}</TableCell>
            <TableCell className="text-right">{formatMoney(month.chargedMinor)}</TableCell>
            <TableCell className="hidden text-right sm:table-cell">{month.paymentCount}</TableCell>
            <TableCell className="pr-5 text-right">{formatMoney(month.collectedMinor)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
