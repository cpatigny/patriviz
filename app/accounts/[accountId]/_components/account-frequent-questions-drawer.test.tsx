import { beforeAll, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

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

    expect(getRenderedQuestions()).toEqual(
      getAccountDetailFaqItems(accountKind).map((item) => item.question),
    );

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

  it('labels the mobile header help action and opens the existing FAQ', () => {
    render(<AccountFrequentQuestionsDrawer accountKind="PEA" headerAction />);
    const trigger = screen.getByRole('button', {
      name: 'Ouvrir les questions fréquentes — Aide',
    });
    expect(trigger).toHaveTextContent('Aide');
    expect(trigger).toHaveClass('h-11');
    fireEvent.click(trigger);
    expect(
      screen.getByRole('heading', { name: 'Questions fréquentes' }),
    ).toBeVisible();
  });

  it('caps the directional panel to the viewport through the sm breakpoint', () => {
    render(<AccountFrequentQuestionsDrawer accountKind="PEA" />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Ouvrir les questions fréquentes',
      }),
    );

    expect(screen.getByRole('dialog')).toHaveClass(
      'data-[vaul-drawer-direction=right]:!w-full',
      'data-[vaul-drawer-direction=right]:!max-w-full',
      'sm:data-[vaul-drawer-direction=right]:!w-full',
      'sm:data-[vaul-drawer-direction=right]:!max-w-[42rem]',
    );
  });

  it('moves focus into the drawer and restores the global trigger after Escape', async () => {
    render(<AccountFrequentQuestionsDrawer accountKind="PEA" />);

    const trigger = screen.getByRole('button', {
      name: 'Ouvrir les questions fréquentes',
    });
    trigger.focus();
    fireEvent.click(trigger);

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Fermer les questions fréquentes' }),
      ).toHaveFocus();
    });

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    await waitFor(() => expect(trigger).toHaveFocus());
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
    fireEvent.click(
      screen.getByRole('button', { name: 'Toutes les questions' }),
    );

    for (const item of getAccountDetailFaqItems(
      PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    )) {
      expect(screen.getByRole('button', { name: item.question })).toBeVisible();
    }
  });

  it('restores the entry point topic each time a contextual drawer reopens', async () => {
    render(
      <AccountFrequentQuestionsDrawer
        accountKind={PORTFOLIO_ACCOUNT_KINDS.lifeInsurance}
        initialTopic="supports"
        trigger="Comprendre les supports"
      />,
    );

    const trigger = screen.getByRole('button', {
      name: 'Comprendre les supports',
    });
    fireEvent.click(trigger);
    fireEvent.click(
      screen.getByRole('button', { name: 'Toutes les questions' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Fermer les questions fréquentes' }),
    );

    await waitFor(() => expect(trigger).toHaveFocus());
    fireEvent.click(trigger);

    expect(screen.getByTestId('account-faq-active-topic')).toHaveTextContent(
      'Supports',
    );
  });

  it('opens fiscal explanations rather than an empty topic for a PEA', () => {
    render(
      <AccountFrequentQuestionsDrawer
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        initialTopic="fiscality"
        trigger="Comprendre la fiscalité"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Comprendre la fiscalité' }),
    );

    expect(
      screen.getByRole('button', {
        name: 'Que représente la valeur après fiscalité estimée ?',
      }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'À quoi servent les opérations ?' }),
    ).not.toBeInTheDocument();
  });

  it.each([
    PORTFOLIO_ACCOUNT_KINDS.livretA,
    PORTFOLIO_ACCOUNT_KINDS.termDeposit,
  ])(
    'hides empty support topics and falls back to all questions for %s',
    (accountKind) => {
      render(
        <AccountFrequentQuestionsDrawer
          accountKind={accountKind}
          initialTopic="supports"
        />,
      );
      fireEvent.click(
        screen.getByRole('button', { name: 'Ouvrir les questions fréquentes' }),
      );
      expect(
        screen.queryByRole('button', { name: 'Supports' }),
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Toutes les questions' }),
      ).toHaveAttribute('aria-pressed', 'true');
      expect(
        screen.getByRole('button', {
          name: 'Quel montant Patriviz affiche-t-il pour ce compte ?',
        }),
      ).toBeVisible();
    },
  );

  it('shows practical security operations only in the relevant topic', () => {
    render(
      <AccountFrequentQuestionsDrawer
        accountKind="PEA"
        initialTopic="operations"
      />,
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Ouvrir les questions fréquentes' }),
    );
    expect(
      screen.getByRole('button', {
        name: 'Quelle différence entre un versement et un achat ?',
      }),
    ).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Comment saisir un fractionnement ou un regroupement ?',
      }),
    );
    expect(screen.getByText(/ne créez pas une vente séparée/i)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Valorisations' }));
    expect(
      screen.queryByRole('button', {
        name: 'Comment enregistrer un dividende ?',
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Dois-je actualiser mes valorisations à une fréquence précise ?',
      }),
    ).toBeVisible();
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

function getRenderedQuestions() {
  return screen
    .queryAllByTestId('account-faq-question')
    .map((question) => question.textContent);
}
