'use client';

/**
 * @fileoverview Shared Base UI tabs primitive styled for the application.
 */

import { Tabs as TabsPrimitive } from '@base-ui/react/tabs';
import { cva, type VariantProps } from 'class-variance-authority';
import Link, { type LinkProps } from 'next/link';
import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

/**
 * Shared tabs root.
 *
 * @returns The Base UI tabs root with project layout defaults.
 */
function Tabs({
  className,
  orientation = 'horizontal',
  ...props
}: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation}
      className={cn(
        'group/tabs flex gap-2 data-horizontal:flex-col',
        className,
      )}
      {...props}
    />
  );
}

const tabsListVariants = cva(
  'group/tabs-list inline-flex w-fit items-center justify-center rounded-lg p-[0.1875rem] text-muted-foreground group-data-vertical/tabs:flex-col data-[variant=line]:rounded-none',
  {
    variants: {
      variant: {
        accent:
          'flex w-full flex-nowrap justify-start gap-0.5 rounded-lg border border-border bg-card px-0.5 py-1 min-[28.125rem]:gap-1 min-[28.125rem]:rounded-xl min-[28.125rem]:p-1 sm:w-fit sm:gap-1.5 sm:rounded-2xl sm:p-1.5',
        compact:
          'flex w-fit flex-nowrap justify-start gap-1 rounded-lg border border-border bg-card p-1',
        default: 'bg-muted',
        line: 'gap-1 bg-transparent',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

const tabsTriggerVariants = cva(
  [
    "relative inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-transparent px-1.5 py-0.5 text-sm font-medium whitespace-nowrap text-foreground/60 transition-all group-data-vertical/tabs:w-full group-data-vertical/tabs:justify-start hover:text-foreground focus-visible:border-ring focus-visible:ring-[0.1875rem] focus-visible:ring-ring/50 focus-visible:outline-1 focus-visible:outline-ring has-data-[icon=inline-end]:pr-1 has-data-[icon=inline-start]:pl-1 aria-disabled:pointer-events-none aria-disabled:opacity-50 dark:text-muted-foreground dark:hover:text-foreground group-data-[variant=default]/tabs-list:data-active:shadow-sm group-data-[variant=line]/tabs-list:data-active:shadow-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    'group-data-[variant=line]/tabs-list:bg-transparent group-data-[variant=line]/tabs-list:data-active:bg-transparent dark:group-data-[variant=line]/tabs-list:data-active:border-transparent dark:group-data-[variant=line]/tabs-list:data-active:bg-transparent',
    'data-active:text-foreground group-data-[variant=default]/tabs-list:data-active:bg-background dark:group-data-[variant=default]/tabs-list:data-active:border-input dark:group-data-[variant=default]/tabs-list:data-active:bg-input/30 dark:data-active:text-foreground',
    'group-data-[variant=accent]/tabs-list:rounded-md group-data-[variant=accent]/tabs-list:px-1.5 group-data-[variant=accent]/tabs-list:py-1 group-data-[variant=accent]/tabs-list:text-[0.72rem] group-data-[variant=accent]/tabs-list:text-zinc-300 group-data-[variant=accent]/tabs-list:hover:bg-muted group-data-[variant=accent]/tabs-list:hover:text-white group-data-[variant=accent]/tabs-list:data-active:border-transparent group-data-[variant=accent]/tabs-list:data-active:bg-app-accent-muted group-data-[variant=accent]/tabs-list:data-active:text-app-accent-soft group-data-[variant=accent]/tabs-list:data-active:shadow-none group-data-[variant=accent]/tabs-list:data-active:hover:bg-[rgb(53_215_164_/_0.18)] group-data-[variant=accent]/tabs-list:data-active:hover:text-white group-data-[variant=accent]/tabs-list:min-[28.125rem]:rounded-lg group-data-[variant=accent]/tabs-list:min-[28.125rem]:px-3 group-data-[variant=accent]/tabs-list:min-[28.125rem]:py-1.5 group-data-[variant=accent]/tabs-list:min-[28.125rem]:text-xs group-data-[variant=accent]/tabs-list:sm:rounded-xl group-data-[variant=accent]/tabs-list:sm:px-4 group-data-[variant=accent]/tabs-list:sm:py-2.5 group-data-[variant=accent]/tabs-list:sm:text-sm',
    'after:absolute after:bg-foreground after:opacity-0 after:transition-opacity group-data-horizontal/tabs:after:inset-x-0 group-data-horizontal/tabs:after:bottom-[-0.3125rem] group-data-horizontal/tabs:after:h-0.5 group-data-vertical/tabs:after:inset-y-0 group-data-vertical/tabs:after:-right-1 group-data-vertical/tabs:after:w-0.5 group-data-[variant=line]/tabs-list:data-active:after:opacity-100',
  ],
  {
    variants: {
      element: {
        link: 'after:hidden',
        trigger: 'disabled:pointer-events-none disabled:opacity-50',
      },
      variant: {
        compact:
          'flex-none rounded-md px-2.5 py-1.5 text-xs text-zinc-300 hover:bg-muted hover:text-white data-active:border-transparent data-active:bg-[var(--app-surface-active)] data-active:text-white data-active:shadow-none data-active:hover:bg-app-fill-hover data-active:hover:text-white',
        default: '',
      },
    },
    defaultVariants: {
      element: 'trigger',
      variant: 'default',
    },
  },
);

/**
 * Shared tab list with default and line variants.
 *
 * @returns A styled tab list container.
 */
function TabsList({
  className,
  variant = 'default',
  ...props
}: TabsPrimitive.List.Props & VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    />
  );
}

/**
 * Shared tab list styling for navigation links outside a Base UI tab root.
 *
 * @returns A semantic tablist container for page-level tab navigation.
 */
function TabsNavigationList({
  className,
  variant = 'default',
  ...props
}: ComponentProps<'div'> & VariantProps<typeof tabsListVariants>) {
  return (
    <div
      role="tablist"
      data-slot="tabs-navigation-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    />
  );
}

/**
 * Shared tab trigger.
 *
 * @returns A styled tab button.
 */
function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(tabsTriggerVariants({ element: 'trigger' }), className)}
      {...props}
    />
  );
}

type TabsLinkProps = LinkProps &
  Omit<ComponentProps<'a'>, keyof LinkProps> & {
    active?: boolean;
  };

/**
 * Shared tab-styled navigation link for server-rendered tab filters.
 *
 * @returns A link that reuses the tab trigger visual treatment.
 */
function TabsLink({ active = false, className, ...props }: TabsLinkProps) {
  return (
    <Link
      data-slot="tabs-link"
      data-active={active ? '' : undefined}
      role="tab"
      aria-selected={active}
      aria-current={active ? 'page' : undefined}
      className={cn(tabsTriggerVariants({ element: 'link' }), className)}
      {...props}
    />
  );
}

/**
 * Shared tab panel.
 *
 * @returns A tab content panel.
 */
function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn('flex-1 text-sm outline-none', className)}
      {...props}
    />
  );
}

export {
  Tabs,
  TabsList,
  TabsNavigationList,
  TabsTrigger,
  TabsLink,
  TabsContent,
  tabsListVariants,
  tabsTriggerVariants,
};
