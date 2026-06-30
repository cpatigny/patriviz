import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';

import {
  AccountDetailFaqSection,
  getAccountDetailFaqItems,
} from './account-detail-faq-section';

describe('account detail FAQ section', () => {
  it('explains balance accounts with solde initial and solde relevé wording', () => {
    const items = getAccountDetailFaqItems(PORTFOLIO_ACCOUNT_KINDS.livretA);
    const combinedCopy = getCombinedFaqCopy(items);

    expect(combinedCopy).toContain('solde relevé');
    expect(combinedCopy).toContain('solde initial');
    expect(combinedCopy).toContain('versement ne change pas le solde affiché');
    expect(combinedCopy).toContain('mouvements ne correspondent pas');
    expect(combinedCopy).not.toContain('position initiale');
  });

  it('adds opening-date guidance for PEL and CEL accounts', () => {
    const pelCopy = getCombinedFaqCopy(
      getAccountDetailFaqItems(PORTFOLIO_ACCOUNT_KINDS.pel),
    );
    const celCopy = getCombinedFaqCopy(
      getAccountDetailFaqItems(PORTFOLIO_ACCOUNT_KINDS.cel),
    );

    expect(pelCopy).toContain('date d’ouverture');
    expect(celCopy).toContain('date d’ouverture');
  });

  it('explains security accounts with position initiale and realized gain wording', () => {
    const items = getAccountDetailFaqItems(PORTFOLIO_ACCOUNT_KINDS.brokerage);
    const combinedCopy = getCombinedFaqCopy(items);

    expect(combinedCopy).toContain('position initiale');
    expect(combinedCopy).toContain('gain réellement réalisé');
    expect(combinedCopy).toContain(
      'valorisation ne compte pas comme une vente',
    );
    expect(combinedCopy).not.toContain('liquidités');
  });

  it('explains assurance-vie support tracking without cash-balance wording', () => {
    const items = getAccountDetailFaqItems(
      PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    );
    const combinedCopy = getCombinedFaqCopy(items);

    expect(combinedCopy).toContain('fonds euros');
    expect(combinedCopy).toContain('unités de compte');
    expect(combinedCopy).toContain('montant déjà placé sur ce support');
    expect(combinedCopy).not.toContain('liquidités');
  });

  it('adds availability guidance for employee savings accounts', () => {
    const peeCopy = getCombinedFaqCopy(
      getAccountDetailFaqItems(PORTFOLIO_ACCOUNT_KINDS.pee),
    );
    const percoCopy = getCombinedFaqCopy(
      getAccountDetailFaqItems(PORTFOLIO_ACCOUNT_KINDS.perco),
    );

    expect(peeCopy).toContain('date de disponibilité');
    expect(percoCopy).toContain('date de disponibilité');
  });

  it('explains crypto accounts with wallet and market price wording', () => {
    const items = getAccountDetailFaqItems(PORTFOLIO_ACCOUNT_KINDS.crypto);
    const combinedCopy = getCombinedFaqCopy(items);

    expect(combinedCopy).toContain('portefeuille crypto');
    expect(combinedCopy).toContain('prix de marché');
    expect(combinedCopy).toContain('position initiale');
  });

  it('renders the FAQ heading and contextual introduction', () => {
    render(
      <AccountDetailFaqSection accountKind={PORTFOLIO_ACCOUNT_KINDS.pea} />,
    );

    expect(
      screen.getByRole('heading', { name: 'Questions fréquentes' }),
    ).toBeVisible();
    expect(
      screen.getByText(/valeur affichée, point de départ et mouvements/u),
    ).toBeVisible();
    expect(
      screen.getByRole('button', {
        name: 'À quoi sert une position initiale ?',
      }),
    ).toBeVisible();
  });
});

function getCombinedFaqCopy(
  items: ReturnType<typeof getAccountDetailFaqItems>,
) {
  return items.flatMap((item) => [item.question, item.answer]).join(' ');
}
