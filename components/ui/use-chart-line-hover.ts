'use client';

/**
 * @fileoverview Shared hover affordance for secondary chart lines.
 */

import { useState } from 'react';

const DEFAULT_INACTIVE_LINE_OPACITY = 0.42;
const DEFAULT_LINE_STROKE_WIDTH = 1.5;
const DEFAULT_HOVERED_LINE_STROKE_WIDTH = 2.5;

/**
 * Provides consistent hover emphasis for secondary line-chart series.
 *
 * @returns Hovered line state plus props for one secondary chart line.
 */
export function useChartLineHover() {
  const [hoveredDataKey, setHoveredDataKey] = useState<string | null>(null);

  /**
   * Builds Recharts line props for the requested data key.
   *
   * @param dataKey Series data key.
   * @returns Mouse handlers, opacity, and stroke width for a secondary line.
   */
  function getLineHoverProps(dataKey: string) {
    return {
      onMouseEnter: () => setHoveredDataKey(dataKey),
      onMouseLeave: () => setHoveredDataKey(null),
      opacity:
        hoveredDataKey && hoveredDataKey !== dataKey
          ? DEFAULT_INACTIVE_LINE_OPACITY
          : 1,
      strokeWidth:
        hoveredDataKey === dataKey
          ? DEFAULT_HOVERED_LINE_STROKE_WIDTH
          : DEFAULT_LINE_STROKE_WIDTH,
    };
  }

  return {
    getLineHoverProps,
    hoveredDataKey,
  };
}
