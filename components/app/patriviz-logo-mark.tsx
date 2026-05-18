import type { SVGProps } from 'react';

type PatrivizLogoMarkProps = SVGProps<SVGSVGElement> & {
  backgroundFill?: string;
  backgroundOpacity?: number;
  lineFill?: string;
  lineOpacity?: {
    first: number;
    second: number;
    third: number;
  };
};

/**
 * Shared raw Patriviz SVG mark. It intentionally avoids Tailwind classes and
 * app-only helpers so it can render both in the React app and in Next's
 * `ImageResponse` Open Graph renderer.
 *
 * @param props SVG props plus optional color tokens for the mark.
 * @returns The Patriviz portfolio trajectory mark.
 */
export function PatrivizLogoMark({
  backgroundFill = 'currentColor',
  backgroundOpacity = 0.1,
  lineFill = 'currentColor',
  lineOpacity = {
    first: 0.25,
    second: 0.35,
    third: 0.45,
  },
  ...props
}: PatrivizLogoMarkProps) {
  return (
    <svg
      fill="none"
      viewBox="0 0 32 32"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <rect
        fill={backgroundFill}
        fillOpacity={backgroundOpacity}
        height="32"
        rx="8"
        width="32"
      />
      <path
        d="M7.75 24.5V7"
        stroke={lineFill}
        strokeLinecap="round"
        strokeOpacity={lineOpacity.first}
        strokeWidth="2.125"
      />
      <path
        d="M13.5 24.5V11.5"
        stroke={lineFill}
        strokeLinecap="round"
        strokeOpacity={lineOpacity.second}
        strokeWidth="2.125"
      />
      <path
        d="M19.25 24.5V8.75"
        stroke={lineFill}
        strokeLinecap="round"
        strokeOpacity={lineOpacity.third}
        strokeWidth="2.125"
      />
      <path
        d="M7.5 22.625L13.25 16.875L18.75 20.375L25.875 11"
        stroke={lineFill}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.5"
      />
      <circle cx="7.5" cy="22.625" fill={lineFill} r="2" />
      <circle cx="13.25" cy="16.875" fill={lineFill} r="2" />
      <circle cx="18.75" cy="20.375" fill={lineFill} r="2" />
      <circle cx="25.875" cy="11" fill={lineFill} r="2" />
    </svg>
  );
}
