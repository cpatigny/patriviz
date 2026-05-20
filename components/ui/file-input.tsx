import { Upload } from 'lucide-react';
import type { ComponentProps } from 'react';

import { appFormControlClassName } from '@/lib/styles/form-controls';
import { cn } from '@/lib/utils';

type FileInputProps = Omit<ComponentProps<'input'>, 'onChange' | 'type'> & {
  fileName?: string | null;
  onFileChange?: (file: File | null) => void | Promise<void>;
};

/**
 * Styled single-file input that preserves the native file control semantics.
 *
 * @param props Native input props plus the selected display name.
 * @returns A themed file picker surface backed by a real file input.
 */
function FileInput({
  className,
  disabled,
  fileName,
  id,
  onFileChange,
  ...props
}: FileInputProps) {
  const selectedFileName = fileName?.trim();

  return (
    <label
      className={cn(
        'group/file-input relative flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-[0.6875rem] text-sm',
        appFormControlClassName,
        'hover:border-app-border-hover hover:bg-muted/80',
        'has-disabled:cursor-not-allowed has-disabled:opacity-50 has-disabled:hover:border-border has-disabled:hover:bg-muted',
        'has-focus-visible:border-app-border-hover has-focus-visible:ring-3 has-focus-visible:ring-ring/50',
        className,
      )}
      htmlFor={id}
    >
      <input
        id={id}
        type="file"
        className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-not-allowed"
        disabled={disabled}
        onChange={(event) => {
          void onFileChange?.(event.currentTarget.files?.[0] ?? null);
        }}
        {...props}
      />
      <span className="flex min-w-0 items-center gap-2">
        <Upload aria-hidden="true" className="size-4 text-muted-foreground" />
        <span className="truncate text-white">
          {selectedFileName || 'Choisir un fichier'}
        </span>
      </span>
      <span className="shrink-0 rounded-full border border-border bg-background/70 px-2 py-0.5 text-xs text-muted-foreground">
        CSV
      </span>
    </label>
  );
}

export { FileInput };
