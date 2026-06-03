import { Badge } from '@/components/ui/badge';
import {
  BILLING_PLAN_LABELS,
  BILLING_PLANS,
  type BillingPlan,
} from '@/lib/billing/billing-plans';
import { cn } from '@/lib/utils';

const BILLING_PLAN_BADGE_CLASSES = {
  [BILLING_PLANS.free]:
    'border border-zinc-300 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-300',
  [BILLING_PLANS.essential]:
    'border border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-400/25 dark:bg-teal-400/10 dark:text-teal-300',
  [BILLING_PLANS.pro]:
    'border border-yellow-300 bg-yellow-100 text-yellow-800 dark:border-yellow-300/35 dark:bg-yellow-300/15 dark:text-yellow-200',
} as const satisfies Record<BillingPlan, string>;

type BillingPlanBadgeProps = {
  'aria-hidden'?: boolean;
  className?: string;
  plan: BillingPlan;
};

/**
 * Displays the current billing plan as a compact identity badge.
 *
 * @param props Current billing plan and optional layout class.
 * @returns Plan badge for account menus.
 */
export function BillingPlanBadge({
  'aria-hidden': ariaHidden,
  className,
  plan,
}: BillingPlanBadgeProps) {
  return (
    <Badge
      aria-hidden={ariaHidden}
      aria-label={ariaHidden ? undefined : `Plan ${BILLING_PLAN_LABELS[plan]}`}
      className={cn(BILLING_PLAN_BADGE_CLASSES[plan], className)}
      size="status"
    >
      {BILLING_PLAN_LABELS[plan]}
    </Badge>
  );
}
