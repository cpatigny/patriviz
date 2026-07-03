'use client';

/**
 * @fileoverview Contextual FAQ for account-detail pages.
 */

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_ACCOUNT_KIND_LABELS,
} from '@/lib/constants/portfolio';
import {
  getPortfolioAccountBehavior,
  isSingleBalancePortfolioAccountKind,
} from '@/lib/portfolio/portfolio-account-behavior';
import type { PortfolioAccountKind } from '@/lib/types/portfolio';

type AccountDetailFaqItem = {
  answer: string;
  question: string;
};

type AccountDetailFaqSectionProps = {
  accountKind: PortfolioAccountKind;
};

const BALANCE_INTRO_ITEM: AccountDetailFaqItem = {
  question: 'Quel montant Patriviz affiche-t-il pour ce compte ?',
  answer:
    'Patriviz affiche le dernier solde relevé que vous avez saisi. C’est le montant vu sur votre banque à une date donnée.',
};

const POSITION_INTRO_ITEM: AccountDetailFaqItem = {
  question: 'Quel montant Patriviz affiche-t-il pour ce compte ?',
  answer:
    'Patriviz affiche la dernière valorisation saisie pour les lignes de ce compte. Elle représente leur valeur actuelle à une date donnée.',
};

const SUPPORT_INTRO_ITEM: AccountDetailFaqItem = {
  question: 'Quel montant Patriviz affiche-t-il pour ce compte ?',
  answer:
    'Patriviz affiche la dernière valorisation saisie pour les supports de ce compte. Elle représente leur valeur réelle à une date donnée.',
};

const CRYPTO_INTRO_ITEM: AccountDetailFaqItem = {
  question: 'Quel montant Patriviz affiche-t-il pour ce compte ?',
  answer:
    'Patriviz affiche la dernière valorisation saisie pour vos crypto-actifs. Elle représente leur valeur de marché à une date donnée.',
};

const BALANCE_ACCOUNT_ITEMS: AccountDetailFaqItem[] = [
  {
    question: 'Pourquoi mon versement ne change pas le solde affiché ?',
    answer:
      'Le solde affiché vient du dernier solde relevé saisi. Un versement, un retrait ou un intérêt explique l’évolution du compte, mais ne remplace pas le solde vu sur votre banque.',
  },
  {
    question: 'À quoi sert le solde initial ?',
    answer:
      'Il pose le solde du compte au moment où vous commencez le suivi dans Patriviz. Cela évite de saisir tous les anciens versements, retraits et intérêts.',
  },
  {
    question: 'Quand ajouter un solde relevé ?',
    answer:
      'Ajoutez un solde relevé quand vous voulez mettre à jour le montant réel du compte, par exemple après avoir consulté votre banque.',
  },
  {
    question: 'Pourquoi mes mouvements ne correspondent pas au solde relevé ?',
    answer:
      'Il manque peut-être un versement, un retrait ou des intérêts. C’est aussi normal si vous avez commencé le suivi en cours de route. Dans ce cas, le solde relevé reste le montant affiché, même si l’historique des mouvements est incomplet.',
  },
];

const BANK_SAVINGS_DATE_ITEM: AccountDetailFaqItem = {
  question: 'Pourquoi la date d’ouverture est importante ?',
  answer:
    'Elle peut être utilisée pour certaines règles fiscales ou estimations propres à ce type de compte.',
};

const TERM_DEPOSIT_ITEMS: AccountDetailFaqItem[] = [
  {
    question: 'À quoi sert la valeur actuelle ?',
    answer:
      'Elle indique le montant visible sur votre relevé ou espace bancaire. C’est cette valeur qui entre dans le patrimoine total.',
  },
  {
    question: 'Quand mettre à jour la valeur actuelle ?',
    answer:
      'Mettez-la à jour quand votre banque affiche un nouveau montant, par exemple après le versement d’intérêts ou à l’échéance.',
  },
  {
    question: 'À quoi servent les mouvements ?',
    answer:
      'Ils permettent de noter le dépôt, les intérêts ou la sortie à l’échéance si vous voulez garder un historique détaillé.',
  },
];

const SECURITY_ACCOUNT_ITEMS: AccountDetailFaqItem[] = [
  {
    question: 'À quoi sert une position initiale ?',
    answer:
      'Elle indique les titres que vous aviez déjà au début du suivi. Vous évitez ainsi de ressaisir tous les anciens achats.',
  },
  {
    question:
      'Pourquoi un achat ne suffit pas à connaître la valeur actuelle ?',
    answer:
      'Un achat indique ce que vous avez acheté et à quel prix. La valeur actuelle dépend du prix des titres aujourd’hui, donc elle vient des valorisations.',
  },
  {
    question: 'À quoi servent les opérations ?',
    answer:
      'Elles gardent l’historique des versements, achats, ventes et revenus. Elles aident à comprendre ce que vous possédez, ce que vous avez investi et ce qui a changé.',
  },
  {
    question: 'Je commence avec un portefeuille déjà existant : que saisir ?',
    answer:
      'Ajoutez une position initiale pour chaque ligne déjà présente dans votre portefeuille, puis ajoutez les nouvelles opérations et valorisations à partir de maintenant.',
  },
];

const BROKERAGE_EXTRA_ITEM: AccountDetailFaqItem = {
  question: 'Pourquoi une valorisation ne compte pas comme une vente ?',
  answer:
    'Une valorisation met seulement à jour la valeur actuelle. Le gain réellement réalisé apparaît quand vous enregistrez une vente.',
};

const CRYPTO_ACCOUNT_ITEMS: AccountDetailFaqItem[] = [
  {
    question: 'À quoi sert une position initiale ?',
    answer:
      'Elle indique les crypto-actifs que vous aviez déjà au début du suivi, sans ressaisir tous les anciens achats.',
  },
  {
    question: 'Pourquoi un achat ne donne pas la valeur actuelle ?',
    answer:
      'Un achat indique la quantité acquise et son coût. La valeur actuelle dépend du prix de marché, donc elle vient des valorisations.',
  },
  {
    question: 'Pourquoi la valeur change alors que je n’ai rien fait ?',
    answer:
      'Parce que le prix de marché change, même sans achat ni vente de votre part.',
  },
  {
    question:
      'Je commence avec un portefeuille crypto déjà existant : que saisir ?',
    answer:
      'Ajoutez une position initiale pour les actifs déjà détenus, puis suivez les nouveaux achats, ventes ou transferts importants.',
  },
];

const SUPPORT_ACCOUNT_ITEMS: AccountDetailFaqItem[] = [
  {
    question: 'À quoi sert une position initiale ?',
    answer:
      'Elle indique le montant déjà placé sur ce support au début du suivi. Vous évitez de recréer tous les anciens versements ou arbitrages.',
  },
  {
    question: 'Pourquoi une opération ne met pas à jour la valeur affichée ?',
    answer:
      'Une opération indique ce qui a été placé ou retiré. La valeur affichée vient de la dernière valorisation saisie.',
  },
  {
    question: 'Quand ajouter une valorisation ?',
    answer:
      'Ajoutez une valorisation quand vous voulez saisir la valeur réelle du compte ou de ses supports, par exemple depuis un relevé.',
  },
  {
    question: 'Je commence avec un compte déjà existant : que saisir ?',
    answer:
      'Ajoutez les supports que vous avez déjà, puis une position initiale pour indiquer le montant placé. Ajoutez aussi une valorisation actuelle pour afficher la valeur réelle.',
  },
];

const LIFE_INSURANCE_EXTRA_ITEM: AccountDetailFaqItem = {
  question: 'Pourquoi ajouter des supports ?',
  answer:
    'Une assurance-vie peut contenir plusieurs fonds euros ou unités de compte. Les supports permettent de suivre leur valeur séparément.',
};

const EMPLOYEE_SAVINGS_EXTRA_ITEM: AccountDetailFaqItem = {
  question: 'Pourquoi la date de disponibilité est importante ?',
  answer:
    'Elle aide à comprendre quelles sommes sont disponibles et lesquelles restent bloquées.',
};

/**
 * Returns the FAQ questions shown on one account detail page.
 *
 * @param accountKind Account kind used to select product-specific wording.
 * @returns Ordered FAQ items for the account.
 */
export function getAccountDetailFaqItems(
  accountKind: PortfolioAccountKind,
): AccountDetailFaqItem[] {
  if (isSingleBalancePortfolioAccountKind(accountKind)) {
    if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
      return [BALANCE_INTRO_ITEM, ...TERM_DEPOSIT_ITEMS];
    }

    if (
      accountKind === PORTFOLIO_ACCOUNT_KINDS.pel ||
      accountKind === PORTFOLIO_ACCOUNT_KINDS.cel
    ) {
      return [
        BALANCE_INTRO_ITEM,
        ...BALANCE_ACCOUNT_ITEMS,
        BANK_SAVINGS_DATE_ITEM,
      ];
    }

    return [BALANCE_INTRO_ITEM, ...BALANCE_ACCOUNT_ITEMS];
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return [CRYPTO_INTRO_ITEM, ...CRYPTO_ACCOUNT_ITEMS];
  }

  const behavior = getPortfolioAccountBehavior(accountKind);

  if (behavior.presentationFamily === 'support') {
    if (accountKind === PORTFOLIO_ACCOUNT_KINDS.lifeInsurance) {
      return [
        SUPPORT_INTRO_ITEM,
        LIFE_INSURANCE_EXTRA_ITEM,
        ...SUPPORT_ACCOUNT_ITEMS,
      ];
    }

    if (
      accountKind === PORTFOLIO_ACCOUNT_KINDS.pee ||
      accountKind === PORTFOLIO_ACCOUNT_KINDS.perco
    ) {
      return [
        SUPPORT_INTRO_ITEM,
        EMPLOYEE_SAVINGS_EXTRA_ITEM,
        ...SUPPORT_ACCOUNT_ITEMS,
      ];
    }

    return [SUPPORT_INTRO_ITEM, ...SUPPORT_ACCOUNT_ITEMS];
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage) {
    return [
      POSITION_INTRO_ITEM,
      ...SECURITY_ACCOUNT_ITEMS,
      BROKERAGE_EXTRA_ITEM,
    ];
  }

  return [POSITION_INTRO_ITEM, ...SECURITY_ACCOUNT_ITEMS];
}

/**
 * Renders the contextual account FAQ.
 *
 * @param props Account kind used to choose FAQ copy.
 * @returns FAQ section for account detail pages.
 */
export function AccountDetailFaqSection({
  accountKind,
}: AccountDetailFaqSectionProps) {
  const items = getAccountDetailFaqItems(accountKind);
  const accountLabel = PORTFOLIO_ACCOUNT_KIND_LABELS[accountKind];

  return (
    <section className="mt-10 border-t border-border pt-8">
      <div className="max-w-3xl space-y-5">
        <div className="space-y-2">
          <h2 className="text-xl font-semibold tracking-normal text-foreground">
            Questions fréquentes
          </h2>
          <p className="text-sm leading-6 text-muted-foreground">
            Comprendre comment Patriviz suit ce {accountLabel} : valeur
            affichée, point de départ et mouvements.
          </p>
        </div>
        <Accordion className="divide-y divide-border">
          {items.map((item) => (
            <AccordionItem
              key={item.question}
              className="border-b-0"
              value={item.question}
            >
              <AccordionTrigger className="py-4 text-base hover:no-underline">
                {item.question}
              </AccordionTrigger>
              <AccordionContent className="pb-4 text-sm leading-6 text-muted-foreground">
                <p>{item.answer}</p>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
