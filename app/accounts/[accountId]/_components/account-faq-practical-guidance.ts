/** @fileoverview Concise, account-specific help for ongoing portfolio tracking. */
import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import {
  getPortfolioAccountBehavior,
  isSingleBalancePortfolioAccountKind,
} from '@/lib/portfolio/portfolio-account-behavior';
import type { PortfolioAccountKind } from '@/lib/types/portfolio';
import type { AccountFaqTopic } from './account-frequent-questions-topics';

type PracticalFaqItem = {
  question: string;
  answer: string;
  topic: Exclude<AccountFaqTopic, 'general'>;
};

const VALUATION_GUIDANCE: [PracticalFaqItem, PracticalFaqItem] = [
  {
    topic: 'valuations',
    question: 'Dois-je actualiser mes valorisations à une fréquence précise ?',
    answer:
      'Non. Choisissez le rythme qui vous convient, par exemple une fois par mois. Patriviz utilise vos dernières saisies : leur date permet de savoir à quand remonte la valeur affichée.',
  },
  {
    topic: 'valuations',
    question:
      'Pourquoi la valeur affichée diffère-t-elle de celle de mon courtier ?',
    answer:
      'Comparez les dates des valorisations, les supports suivis et les opérations saisies avec votre relevé. Patriviz ne récupère pas automatiquement les cours de votre courtier : une ancienne valorisation peut expliquer l’écart.',
  },
];

const TAX_GUIDANCE: PracticalFaqItem[] = [
  {
    topic: 'fiscality',
    question: 'Que représente la valeur après fiscalité estimée ?',
    answer:
      'C’est une estimation de la valeur restante après application de la fiscalité calculée par Patriviz, selon le type de compte et les informations renseignées. Ce n’est ni un impôt déjà payé, ni une déclaration fiscale. Consultez le détail dans l’onglet Fiscalité.',
  },
  {
    topic: 'fiscality',
    question: 'Pourquoi l’estimation est-elle partielle ou indisponible ?',
    answer:
      'Certaines informations nécessaires au calcul peuvent manquer, ou certains cas ne pas être couverts. L’onglet Fiscalité précise les limites et les données à compléter. Une estimation indisponible ne signifie pas qu’aucun impôt ne serait dû.',
  },
];

const SECURITY_OPERATIONS: PracticalFaqItem[] = [
  {
    topic: 'operations',
    question: 'Quelle différence entre un versement et un achat ?',
    answer:
      'Un versement apporte de l’argent sur le compte. Un achat utilise cet argent pour acquérir des titres. Si votre relevé comporte les deux, enregistrez les deux opérations : elles décrivent deux mouvements différents.',
  },
  {
    topic: 'operations',
    question: 'Comment enregistrer un dividende ?',
    answer:
      'Dans Ajouter une opération, choisissez Dividende et renseignez les informations de votre relevé. S’il est ensuite réinvesti dans un achat de titres, enregistrez aussi cet achat : le revenu et son utilisation sont deux opérations distinctes.',
  },
  {
    topic: 'operations',
    question: 'Comment saisir un fractionnement ou un regroupement ?',
    answer:
      'Dans Ajouter une opération, choisissez Fractionnement ou Regroupement, puis indiquez le support, la date et le rapport d’échange. Si le courtier rembourse une fraction lors d’un regroupement, indiquez la quantité réellement conservée et la compensation en espèces (soulte) dans ce même formulaire. Ne créez pas une vente séparée pour cette fraction.',
  },
];

/**
 * Selects useful ongoing help without offering controls absent from the account.
 * @param accountKind Account family used to choose vocabulary and workflows.
 * @returns Additional FAQ items with explicit topic membership.
 */
export function getAccountPracticalFaqItems(
  accountKind: PortfolioAccountKind,
): PracticalFaqItem[] {
  if (isSingleBalancePortfolioAccountKind(accountKind)) {
    const exempt = [
      PORTFOLIO_ACCOUNT_KINDS.livretA,
      PORTFOLIO_ACCOUNT_KINDS.ldds,
      PORTFOLIO_ACCOUNT_KINDS.lep,
    ].some((kind) => kind === accountKind);
    return [
      {
        topic: 'valuations',
        question: 'Dois-je mettre à jour mon solde à une fréquence précise ?',
        answer:
          'Non. Vous pouvez saisir un nouveau solde relevé au rythme qui vous convient, par exemple une fois par mois. La date affichée indique à quand remonte le montant enregistré dans Patriviz.',
      },
      ...(exempt ? [] : TAX_GUIDANCE),
    ];
  }

  const security =
    getPortfolioAccountBehavior(accountKind).presentationFamily ===
      'position' && accountKind !== PORTFOLIO_ACCOUNT_KINDS.crypto;
  return [
    ...(security ? SECURITY_OPERATIONS : []),
    {
      topic: 'supports',
      question: 'Quelle différence entre archiver un support et le vendre ?',
      answer:
        'Archiver range le support parmi les supports archivés en conservant son historique. Cela n’enregistre ni vente ni montant reçu. Pour noter une sortie réelle, saisissez l’opération correspondante avant d’archiver le support.',
    },
    VALUATION_GUIDANCE[0],
    security
      ? VALUATION_GUIDANCE[1]
      : {
          topic: 'valuations',
          question:
            'Pourquoi la valeur affichée diffère-t-elle de celle de mon relevé ?',
          answer:
            'Comparez les dates des valorisations, les supports suivis et les opérations saisies avec votre relevé. Patriviz utilise les valeurs que vous renseignez, sans les synchroniser automatiquement avec votre établissement.',
        },
    ...TAX_GUIDANCE,
  ];
}
