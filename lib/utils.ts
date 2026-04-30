/**
 * @fileoverview Shared utility helpers used across UI and app code.
 */

import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Merges conditional class names while preserving Tailwind conflict
 * resolution.
 *
 * @param inputs Class name fragments that may be conditional or repeated.
 * @returns One normalized className string ready for JSX output.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
