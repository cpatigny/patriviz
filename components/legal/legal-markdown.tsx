import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { compiler } from 'markdown-to-jsx';

const markdownOptions = {
  disableParsingRawHTML: true,
  forceBlock: true,
  overrides: {
    a: LegalLink,
    h1: {
      component: 'h1',
      props: {
        className:
          'mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl',
      },
    },
    h2: {
      component: 'h2',
      props: {
        className:
          'mt-8 border-t border-border pt-8 text-2xl font-semibold tracking-tight text-white',
      },
    },
    h3: {
      component: 'h3',
      props: {
        className: 'mt-5 text-lg font-semibold text-white',
      },
    },
    li: {
      component: 'li',
      props: {
        className: 'pl-1',
      },
    },
    ol: {
      component: 'ol',
      props: {
        className: 'mt-4 list-decimal space-y-2 pl-6 text-muted-foreground',
      },
    },
    p: {
      component: 'p',
      props: {
        className: 'mt-4 text-base leading-7 text-muted-foreground',
      },
    },
    table: LegalTable,
    td: {
      component: 'td',
      props: {
        className: 'border-b border-border/70 px-4 py-3 align-top',
      },
    },
    th: {
      component: 'th',
      props: {
        className:
          'border-b border-border px-4 py-3 text-left font-medium text-muted-foreground',
      },
    },
    ul: {
      component: 'ul',
      props: {
        className: 'mt-4 list-disc space-y-2 pl-6 text-muted-foreground',
      },
    },
  },
  wrapper: null,
} as const;

/**
 * Renders controlled legal Markdown archives with raw HTML parsing disabled.
 *
 * @param props Markdown content to render.
 * @returns Styled legal document content.
 */
export function LegalMarkdown({ content }: { content: string }) {
  return (
    <article className="min-w-0">{compiler(content, markdownOptions)}</article>
  );
}

function LegalLink({
  children,
  href,
  ...props
}: ComponentPropsWithoutRef<'a'>) {
  return (
    <a
      {...props}
      className="text-white underline underline-offset-4 hover:no-underline"
      href={href}
    >
      {children}
    </a>
  );
}

function LegalTable({
  children,
  ...props
}: ComponentPropsWithoutRef<'table'> & { children?: ReactNode }) {
  return (
    <div className="mt-5 w-full max-w-full min-w-0 overflow-x-auto">
      <table
        {...props}
        className="min-w-[44rem] border-collapse text-left text-sm text-muted-foreground"
      >
        {children}
      </table>
    </div>
  );
}
