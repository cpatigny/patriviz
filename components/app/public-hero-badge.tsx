import type { ReactNode } from 'react';

import { Badge } from '@/components/ui/badge';

/**
 * Accent badge used in public SEO and calculator hero sections.
 */
export function PublicHeroBadge({ children }: { children: ReactNode }) {
  return (
    <Badge
      variant="accent"
      className="border border-accent/20 bg-accent/10 px-4 py-2 text-sm font-medium normal-case tracking-normal text-accent"
    >
      {children}
    </Badge>
  );
}
