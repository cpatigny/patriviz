import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from './tooltip';

describe('TooltipContent', () => {
  it('uses a light popover surface while preserving the dark tooltip treatment', async () => {
    render(
      <TooltipProvider>
        <Tooltip open>
          <TooltipTrigger>Performance</TooltipTrigger>
          <TooltipContent>Calcul disponible.</TooltipContent>
        </Tooltip>
      </TooltipProvider>,
    );

    const tooltipText = await screen.findByText('Calcul disponible.');
    const tooltip = tooltipText.closest('[data-slot="tooltip-content"]');

    expect(tooltip).toHaveClass(
      'bg-popover',
      'text-popover-foreground',
      'border-border',
      'dark:bg-foreground',
      'dark:text-background',
    );
  });
});
