'use client';

/**
 * @fileoverview Reusable French date text input with lightweight slash
 * formatting for `jj/mm/aaaa` values.
 */

import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

import { Input } from './input';

type DateInputProps = Omit<
  ComponentProps<typeof Input>,
  'inputMode' | 'maxLength' | 'onChange' | 'placeholder' | 'type' | 'value'
> & {
  onValueChange: (nextValue: string) => void;
  placeholder?: string;
  value: string;
};

/**
 * Renders a text input that auto-inserts `/` while users type French dates.
 *
 * @param props Date input props.
 * @returns A controlled `jj/mm/aaaa` input.
 */
export function DateInput({
  className,
  onValueChange,
  placeholder = 'jj/mm/aaaa',
  value,
  ...props
}: DateInputProps) {
  return (
    <Input
      {...props}
      autoComplete="off"
      className={cn(!value && 'text-app-text-subtle', className)}
      inputMode="numeric"
      maxLength={10}
      placeholder={placeholder}
      type="text"
      value={value}
      onChange={(event) =>
        onValueChange(formatFrenchDateInputText(event.target.value))
      }
    />
  );
}

/**
 * Formats raw user input as `jj/mm/aaaa` while preserving partial values.
 *
 * @param value Raw typed or pasted value.
 * @returns Slash-formatted date text capped at eight digits.
 */
export function formatFrenchDateInputText(value: string) {
  const digits = value.replace(/\D/gu, '').slice(0, 8);
  const day = digits.slice(0, 2);
  const month = digits.slice(2, 4);
  const year = digits.slice(4, 8);

  if (year) {
    return `${day}/${month}/${year}`;
  }

  if (month) {
    return `${day}/${month}`;
  }

  return day;
}

/**
 * Parses a complete `jj/mm/aaaa` value as a local Date.
 *
 * @param value Formatted date text.
 * @returns Parse status and local Date when valid.
 */
export function parseFrenchDateInputText(
  value: string,
):
  | { status: 'empty' }
  | { status: 'invalid' }
  | { date: Date; status: 'valid' } {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return { status: 'empty' };
  }

  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/u.exec(trimmedValue);

  if (!match) {
    return { status: 'invalid' };
  }

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return { status: 'invalid' };
  }

  return { date, status: 'valid' };
}
