import { beforeAll, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';

import { getAccountDetailFaqItems } from './account-detail-faq-section';
import { AccountFrequentQuestionsDrawer } from './account-frequent-questions-drawer';

describe('AccountFrequentQuestionsDrawer', () => {
  beforeAll(() => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: jest.fn((query: string) => ({
        addEventListener: jest.fn(),
        addListener: jest.fn(),
        dispatchEvent: jest.fn(),
        matches: false,
        media: query,
        onchange: null,
        removeEventListener: jest.fn(),
        removeListener: jest.fn(),
      })),
    });
  });

  it.each([
    PORTFOLIO_ACCOUNT_KINDS.livretA,
    PORTFOLIO_ACCOUNT_KINDS.pea,
    PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    PORTFOLIO_ACCOUNT_KINDS.crypto,
    PORTFOLIO_ACCOUNT_KINDS.termDeposit,
  ])('preserves every selected FAQ item for %s', (accountKind) => {
    render(
      <AccountFrequentQuestionsDrawer
        accountKind={accountKind}
        trigger="Ouvrir l’aide"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir l’aide' }));

    for (const item of getAccountDetailFaqItems(accountKind)) {
      const question = screen.getByRole('button', { name: item.question });

      expect(question).toBeVisible();
      fireEvent.click(question);
      expect(screen.getByText(item.answer)).toBeInTheDocument();
    }
  });

  it('uses the required accessible name for the global question-mark trigger', () => {
    render(<AccountFrequentQuestionsDrawer accountKind="PEA" />);

    expect(
      screen.getByRole('button', { name: 'Ouvrir les questions fréquentes' }),
    ).toBeVisible();
  });

  it('opens a contextual support topic without changing the FAQ items', () => {
    render(
      <AccountFrequentQuestionsDrawer
        accountKind={PORTFOLIO_ACCOUNT_KINDS.lifeInsurance}
        initialTopic="supports"
        trigger="Comprendre les supports"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Comprendre les supports' }),
    );

    expect(screen.getByTestId('account-faq-active-topic')).toHaveTextContent(
      'Supports',
    );
    expect(
      screen.getByRole('button', {
        name: 'Pourquoi ajouter des supports ?',
      }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Général' }));

    for (const item of getAccountDetailFaqItems(
      PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    )) {
      expect(screen.getByRole('button', { name: item.question })).toBeVisible();
    }
  });

  it.each([
    {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
      label: 'Comprendre les opérations',
      topic: 'operations' as const,
      topicLabel: 'Opérations',
    },
    {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
      label: 'Comprendre les valorisations',
      topic: 'valuations' as const,
      topicLabel: 'Valorisations',
    },
    {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
      label: 'Comprendre la fiscalité',
      topic: 'fiscality' as const,
      topicLabel: 'Fiscalité',
    },
  ])(
    'opens %s help on the selected topic',
    ({ accountKind, label, topic, topicLabel }) => {
      render(
        <AccountFrequentQuestionsDrawer
          accountKind={accountKind}
          initialTopic={topic}
          trigger={label}
        />,
      );

      fireEvent.click(screen.getByRole('button', { name: label }));

      expect(screen.getByTestId('account-faq-active-topic')).toHaveTextContent(
        topicLabel,
      );
    },
  );
});
