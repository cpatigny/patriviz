import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { HeroContent } from '@/components/hero-content/hero-content';

describe('HeroContent', () => {
  it('shows signed out state when no session is active', () => {
    render(
      <HeroContent
        isAuthenticated={false}
        currentUserLabel="Aucune session active"
      />,
    );

    expect(screen.getByText('Déconnecté')).toBeInTheDocument();
    expect(screen.getByText('Aucune session active')).toBeInTheDocument();
  });

  it('shows authenticated state and current user label', () => {
    render(
      <HeroContent isAuthenticated currentUserLabel="brother@example.com" />,
    );

    expect(screen.getByText('Authentifié')).toBeInTheDocument();
    expect(screen.getByText('brother@example.com')).toBeInTheDocument();
  });
});
