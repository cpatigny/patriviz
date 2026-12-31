import { beforeAll, describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { mockMatchMedia } from '@/tests/support/dom';

import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer';

describe('Drawer', () => {
  beforeAll(mockMatchMedia);

  it('renders drawer content with accessible title and description', () => {
    render(
      <Drawer open direction="right">
        <DrawerTrigger>Ouvrir</DrawerTrigger>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Détail fiscal</DrawerTitle>
            <DrawerDescription>Explication de calcul.</DrawerDescription>
          </DrawerHeader>
        </DrawerContent>
      </Drawer>,
    );

    expect(screen.getByText('Détail fiscal')).toBeVisible();
    expect(screen.getByText('Explication de calcul.')).toBeVisible();
  });
});
