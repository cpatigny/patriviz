'use client';

/**
 * @fileoverview Shared chart primitives built on Recharts and aligned with the
 * shadcn/Base UI component style used by the app.
 */

import * as React from 'react';
import * as RechartsPrimitive from 'recharts';
import type { TooltipContentProps, TooltipValueType } from 'recharts';

import { cn } from '@/lib/utils';

const THEMES = { light: '', dark: '.dark' } as const;

/**
 * Display metadata for chart series.
 */
export type ChartConfig = Record<
  string,
  {
    color?: string;
    label?: React.ReactNode;
  }
>;

type ChartContextValue = {
  config: ChartConfig;
};

type ChartSize = {
  height: number;
  width: number;
};

const ChartContext = React.createContext<ChartContextValue | null>(null);

/**
 * Reads the chart configuration attached to the current chart container.
 *
 * @returns The closest chart configuration.
 * @throws When used outside of a ChartContainer.
 */
function useChart() {
  const context = React.use(ChartContext);

  if (!context) {
    throw new Error('useChart must be used within a <ChartContainer />');
  }

  return context;
}

/**
 * Responsive chart wrapper that provides shadcn-compatible CSS variables for
 * configured series colors.
 *
 * @param props Chart configuration, chart element, and optional className.
 * @returns A responsive Recharts container.
 */
export function ChartContainer({
  children,
  className,
  config,
  id,
  ...props
}: React.ComponentProps<'div'> & {
  children: React.ReactElement;
  config: ChartConfig;
}) {
  const uniqueId = React.useId();
  const chartId = `chart-${sanitizeChartIdentifier(id ?? uniqueId)}`;
  const containerRef = React.useRef<HTMLDivElement>(null);
  const renderableSize = useRenderableChartSize(containerRef);

  return (
    <ChartContext.Provider value={{ config }}>
      <div
        ref={containerRef}
        data-chart={chartId}
        data-slot="chart"
        className={cn(
          'flex aspect-video min-w-0 justify-center text-xs',
          '[&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground',
          '[&_.recharts-cartesian-grid_line[stroke="#ccc"]]:stroke-border/70',
          '[&_.recharts-curve.recharts-tooltip-cursor]:stroke-border',
          '[&_.recharts-dot[stroke="#fff"]]:stroke-transparent',
          'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent',
          '[&_.recharts-polar-grid_[stroke="#ccc"]]:stroke-border',
          '[&_.recharts-radial-bar-background-sector]:fill-muted',
          '[&_.recharts-rectangle.recharts-tooltip-cursor]:fill-muted',
          '[&_.recharts-reference-line_[stroke="#ccc"]]:stroke-border',
          '[&_.recharts-sector[stroke="#fff"]]:stroke-transparent',
          className,
        )}
        {...props}
      >
        <ChartStyle id={chartId} config={config} />
        {renderableSize ? (
          <RechartsPrimitive.ResponsiveContainer
            initialDimension={renderableSize}
            minHeight={0}
            minWidth={0}
          >
            {children}
          </RechartsPrimitive.ResponsiveContainer>
        ) : null}
      </div>
    </ChartContext.Provider>
  );
}

/**
 * Tracks whether a chart wrapper can be measured by Recharts without producing
 * the zero-width/zero-height ResponsiveContainer warning.
 *
 * @param containerRef Chart wrapper element observed for layout size.
 * @returns Positive wrapper dimensions once the chart can be rendered.
 */
function useRenderableChartSize(
  containerRef: React.RefObject<HTMLDivElement | null>,
) {
  const [renderableSize, setRenderableSize] = React.useState<ChartSize | null>(
    null,
  );

  React.useEffect(() => {
    const container = containerRef.current;

    if (!container) {
      return;
    }

    const updateRenderableSize = () => {
      const { height, width } = container.getBoundingClientRect();
      setRenderableSize(
        width > 0 && height > 0
          ? { height: Math.round(height), width: Math.round(width) }
          : null,
      );
    };

    updateRenderableSize();

    const observer = new ResizeObserver(updateRenderableSize);
    observer.observe(container);

    return () => {
      observer.disconnect();
    };
  }, [containerRef]);

  return renderableSize;
}

const ChartStyle = ({ config, id }: { config: ChartConfig; id: string }) => {
  const colorConfig = Object.entries(config).filter(([, value]) => value.color);

  if (colorConfig.length === 0) {
    return null;
  }

  return <style>{getChartStyleText(id, colorConfig)}</style>;
};

function getChartStyleText(
  id: string,
  colorConfig: [string, { color?: string; label?: React.ReactNode }][],
) {
  return Object.entries(THEMES)
    .map(
      ([, prefix]) => `${prefix} [data-chart="${id}"] {
${colorConfig
  .map(
    ([key, itemConfig]) =>
      `  --color-${sanitizeChartIdentifier(key)}: ${sanitizeChartColor(
        itemConfig.color ?? '',
      )};`,
  )
  .join('\n')}
}`,
    )
    .join('\n');
}

function sanitizeChartIdentifier(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, '');
}

function sanitizeChartColor(value: string) {
  return value.replace(/[;{}\n\r]/g, '');
}

/**
 * Recharts tooltip primitive exported from the shared chart module.
 */
export const ChartTooltip = RechartsPrimitive.Tooltip;

/**
 * Default tooltip content that uses the nearest ChartContainer configuration
 * for labels and indicator colors.
 *
 * @param props Tooltip state and optional display overrides.
 * @returns Tooltip content for active chart points.
 */
export function ChartTooltipContent({
  active,
  className,
  hideLabel = false,
  hideIndicator = false,
  label,
  payload,
}: TooltipContentProps<TooltipValueType> & {
  className?: string;
  hideIndicator?: boolean;
  hideLabel?: boolean;
}) {
  const { config } = useChart();

  if (!active || !payload?.length) {
    return null;
  }

  return (
    <div
      className={cn(
        'grid min-w-[12rem] gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm shadow-xl',
        className,
      )}
    >
      {hideLabel ? null : (
        <p className="font-medium text-white">{String(label)}</p>
      )}
      <div className="grid gap-1.5">
        {payload.map((item) => (
          <ChartTooltipItem
            key={`${item.dataKey ?? item.name}`}
            config={config}
            hideIndicator={hideIndicator}
            item={item}
          />
        ))}
      </div>
    </div>
  );
}

function ChartTooltipItem({
  config,
  hideIndicator,
  item,
}: {
  config: ChartConfig;
  hideIndicator: boolean;
  item: NonNullable<TooltipContentProps<TooltipValueType>['payload']>[number];
}) {
  const itemKey = String(item.dataKey ?? item.name ?? '');
  const itemConfig = config[itemKey];
  const indicatorColor = itemConfig?.color ?? item.color;

  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-2">
        {hideIndicator ? null : (
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: indicatorColor }}
          />
        )}
        <span className="truncate text-muted-foreground">
          {itemConfig?.label ?? item.name}
        </span>
      </div>
      <span className="font-mono text-xs font-medium tabular-nums text-white">
        {String(item.value)}
      </span>
    </div>
  );
}

/**
 * Recharts legend primitive exported from the shared chart module.
 */
export const ChartLegend = RechartsPrimitive.Legend;
