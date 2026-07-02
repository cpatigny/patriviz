import { render, screen } from '@testing-library/react';
import { describe, expect, it } from '@jest/globals';

import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

describe('SelectTrigger', () => {
  it('supports the large size variant', () => {
    render(
      <Select>
        <SelectTrigger size="lg">
          <SelectValue placeholder="Sélectionnez un type" />
        </SelectTrigger>
      </Select>,
    );

    const trigger = screen.getByRole('combobox');

    expect(trigger).toHaveAttribute('data-size', 'lg');
    expect(trigger.className).toContain('data-[size=lg]:py-[0.8125rem]');
    expect(trigger.className).toContain(
      'data-placeholder:text-muted-foreground/55',
    );
    expect(trigger.className).toContain(
      'dark:data-placeholder:text-muted-foreground',
    );
  });

  it('supports the large item size variant', () => {
    render(
      <Select open>
        <SelectItem value="pea" size="lg">
          PEA
        </SelectItem>
      </Select>,
    );

    const item = screen.getByRole('option');

    expect(item).toHaveAttribute('data-size', 'lg');
    expect(item.className).toContain('data-[size=lg]:py-2');
    expect(item.className).toContain(
      'rounded-[calc(var(--radius-lg)-0.25rem)]',
    );
  });
});
