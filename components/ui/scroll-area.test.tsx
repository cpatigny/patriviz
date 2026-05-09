import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { ScrollArea, ScrollBar } from './scroll-area';

describe('ScrollArea', () => {
  it('renders scrollable content and a styled scrollbar', () => {
    render(
      <ScrollArea className="max-h-[12rem]" data-testid="scroll-area">
        <div>Scrollable account list</div>
        <ScrollBar />
      </ScrollArea>,
    );

    expect(screen.getByText('Scrollable account list')).toBeInTheDocument();
    expect(screen.getByTestId('scroll-area')).toHaveAttribute(
      'data-slot',
      'scroll-area',
    );
  });
});
