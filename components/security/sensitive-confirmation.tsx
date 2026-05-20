'use client';

/**
 * @fileoverview Shared client state for explicit sensitive-action confirmation
 * text fields.
 */

import {
  useCallback,
  useMemo,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';

import { ActionButton } from '@/components/ui/action';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { Input } from '@/components/ui/input';
import { LoadingSpinner } from '@/components/ui/loading-spinner';

export type SensitiveConfirmationState = ReturnType<
  typeof useSensitiveConfirmationText
>;

/**
 * Tracks a typed confirmation string and whether it exactly matches the
 * expected sensitive-action confirmation text.
 *
 * @param expectedText Exact text required before submitting the action.
 * @returns Confirmation value, setter, reset helper, and exact-match state.
 */
export function useSensitiveConfirmationText(expectedText: string) {
  const [confirmation, setConfirmation] = useState('');
  const resetConfirmation = useCallback(() => setConfirmation(''), []);

  return useMemo(
    () => ({
      confirmation,
      confirmationMatches: confirmation === expectedText,
      resetConfirmation,
      setConfirmation,
    }),
    [confirmation, expectedText, resetConfirmation],
  );
}

/**
 * Standard controlled confirmation input for sensitive actions that require an
 * exact typed phrase before submission.
 *
 * @param props Field id, expected confirmation text, and shared confirmation
 * state returned by `useSensitiveConfirmationText`.
 * @returns Accessible confirmation input with consistent labeling.
 */
export function SensitiveConfirmationField({
  autoFocus = true,
  className,
  confirmationState,
  disabled = false,
  helpId,
  inputId,
  label = 'Confirmation',
  name = 'confirmation',
  required = true,
  showExactTextHelp = false,
  text,
}: {
  autoFocus?: boolean | undefined;
  className?: string | undefined;
  confirmationState: SensitiveConfirmationState;
  disabled?: boolean | undefined;
  helpId?: string | undefined;
  inputId: string;
  label?: string | undefined;
  name?: string | undefined;
  required?: boolean | undefined;
  showExactTextHelp?: boolean | undefined;
  text: string;
}) {
  const describedBy =
    helpId ?? (showExactTextHelp ? `${inputId}-help` : undefined);

  return (
    <div className={className ?? 'space-y-2'}>
      <FormFieldLabel htmlFor={inputId} required={required}>
        {label}
      </FormFieldLabel>
      <Input
        autoFocus={autoFocus}
        autoComplete="off"
        disabled={disabled}
        id={inputId}
        name={name}
        value={confirmationState.confirmation}
        onChange={(event) =>
          confirmationState.setConfirmation(event.target.value)
        }
        placeholder={text}
        required={required}
        aria-describedby={describedBy}
      />
      {showExactTextHelp ? (
        <p id={describedBy} className="text-sm leading-6 text-muted-foreground">
          Saisissez exactement :{' '}
          <span className="font-medium text-zinc-200">{text}</span>
        </p>
      ) : null}
    </div>
  );
}

/**
 * Submit button for sensitive confirmation forms. It centralizes the rule that
 * the destructive or privileged action stays disabled until the exact
 * confirmation text is entered.
 *
 * @param props Action button props plus confirmation and pending state.
 * @returns Submit button with consistent disabled and loading behavior.
 */
export function SensitiveConfirmationSubmitButton({
  children,
  confirmationState,
  iconStart,
  pending,
  ...props
}: Omit<
  ComponentProps<typeof ActionButton>,
  'disabled' | 'iconStart' | 'type'
> & {
  children: ReactNode;
  confirmationState: SensitiveConfirmationState;
  iconStart?: ReactNode | undefined;
  pending: boolean;
}) {
  return (
    <ActionButton
      {...props}
      type="submit"
      disabled={pending || !confirmationState.confirmationMatches}
      iconStart={pending ? <LoadingSpinner /> : iconStart}
    >
      {children}
    </ActionButton>
  );
}
