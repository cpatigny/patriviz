/**
 * @fileoverview Zod-backed form parsers for portfolio account and position
 * actions.
 */

import { z } from 'zod';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_TERM_DEPOSIT_INTEREST_PAYMENT_FREQUENCIES,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';
import { getRequiredPortfolioPositionMetadataFields } from '@/lib/portfolio/position-type-metadata';
import type {
  PortfolioAccountKind,
  PortfolioPositionAssetType,
  PortfolioTermDepositInterestPaymentFrequency,
} from '@/lib/types/portfolio';
import {
  isDateOnlyOnOrBeforeToday,
  isValidDateOnlyString,
} from '@/lib/validation/date-only';
import { getOptionalFormDataString } from '@/lib/validation/form-data';

export const MAX_PORTFOLIO_ACCOUNT_NAME_LENGTH = 120;
export const MAX_PORTFOLIO_ACCOUNT_INSTITUTION_LENGTH = 120;
export const MAX_PORTFOLIO_TERM_DEPOSIT_EARLY_WITHDRAWAL_TERMS_LENGTH = 240;
export const MAX_PORTFOLIO_TERM_DEPOSIT_INTEREST_PAYMENT_DETAILS_LENGTH = 120;
export const MAX_PORTFOLIO_POSITION_LABEL_LENGTH = 120;
export const MAX_PORTFOLIO_POSITION_SYMBOL_LENGTH = 32;
export const MAX_PORTFOLIO_POSITION_METADATA_TEXT_LENGTH = 80;
export const PORTFOLIO_POSITION_ISIN_LENGTH = 12;

const portfolioAccountKindValues = Object.values(PORTFOLIO_ACCOUNT_KINDS) as [
  PortfolioAccountKind,
  ...PortfolioAccountKind[],
];
const portfolioPositionAssetTypeValues = Object.values(
  PORTFOLIO_POSITION_ASSET_TYPES,
) as [PortfolioPositionAssetType, ...PortfolioPositionAssetType[]];
const portfolioTermDepositInterestPaymentFrequencyValues = Object.values(
  PORTFOLIO_TERM_DEPOSIT_INTEREST_PAYMENT_FREQUENCIES,
) as [
  PortfolioTermDepositInterestPaymentFrequency,
  ...PortfolioTermDepositInterestPaymentFrequency[],
];

export const CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS = {
  futureOpenedAt: 'FUTURE_OPENED_AT',
  institutionTooLong: 'INSTITUTION_TOO_LONG',
  invalidOpenedAt: 'INVALID_OPENED_AT',
  invalidKind: 'INVALID_KIND',
  invalidTermDepositEarlyWithdrawalTerms:
    'INVALID_TERM_DEPOSIT_EARLY_WITHDRAWAL_TERMS',
  invalidTermDepositInterestPaymentFrequency:
    'INVALID_TERM_DEPOSIT_INTEREST_PAYMENT_FREQUENCY',
  invalidTermDepositInterestPaymentDetails:
    'INVALID_TERM_DEPOSIT_INTEREST_PAYMENT_DETAILS',
  invalidTermDepositMaturityBeforeOpening:
    'INVALID_TERM_DEPOSIT_MATURITY_BEFORE_OPENING',
  invalidTermDepositMaturityDate: 'INVALID_TERM_DEPOSIT_MATURITY_DATE',
  invalidTermDepositPrincipalAmount: 'INVALID_TERM_DEPOSIT_PRINCIPAL_AMOUNT',
  invalidTermDepositRate: 'INVALID_TERM_DEPOSIT_RATE',
  missingName: 'MISSING_NAME',
  nameTooLong: 'NAME_TOO_LONG',
} as const;

export const UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS = {
  futureOpenedAt: 'FUTURE_OPENED_AT',
  institutionTooLong: 'INSTITUTION_TOO_LONG',
  invalidAccountId: 'INVALID_ACCOUNT_ID',
  invalidOpenedAt: 'INVALID_OPENED_AT',
  invalidKind: 'INVALID_KIND',
  invalidTermDepositEarlyWithdrawalTerms:
    'INVALID_TERM_DEPOSIT_EARLY_WITHDRAWAL_TERMS',
  invalidTermDepositInterestPaymentFrequency:
    'INVALID_TERM_DEPOSIT_INTEREST_PAYMENT_FREQUENCY',
  invalidTermDepositInterestPaymentDetails:
    'INVALID_TERM_DEPOSIT_INTEREST_PAYMENT_DETAILS',
  invalidTermDepositMaturityBeforeOpening:
    'INVALID_TERM_DEPOSIT_MATURITY_BEFORE_OPENING',
  invalidTermDepositMaturityDate: 'INVALID_TERM_DEPOSIT_MATURITY_DATE',
  invalidTermDepositPrincipalAmount: 'INVALID_TERM_DEPOSIT_PRINCIPAL_AMOUNT',
  invalidTermDepositRate: 'INVALID_TERM_DEPOSIT_RATE',
  missingName: 'MISSING_NAME',
  nameTooLong: 'NAME_TOO_LONG',
} as const;

export const ARCHIVE_PORTFOLIO_ACCOUNT_FORM_ERRORS = {
  invalidAccountId: 'INVALID_ACCOUNT_ID',
} as const;

export const RESTORE_PORTFOLIO_ACCOUNT_FORM_ERRORS =
  ARCHIVE_PORTFOLIO_ACCOUNT_FORM_ERRORS;

export const DELETE_PORTFOLIO_ACCOUNT_FORM_ERRORS =
  ARCHIVE_PORTFOLIO_ACCOUNT_FORM_ERRORS;

export const CREATE_PORTFOLIO_POSITION_FORM_ERRORS = {
  invalidAccountId: 'INVALID_ACCOUNT_ID',
  invalidAssetType: 'INVALID_ASSET_TYPE',
  invalidIsin: 'INVALID_ISIN',
  invalidMetadata: 'INVALID_METADATA',
  labelTooLong: 'LABEL_TOO_LONG',
  missingLabel: 'MISSING_LABEL',
  symbolTooLong: 'SYMBOL_TOO_LONG',
} as const;

export const UPDATE_PORTFOLIO_POSITION_FORM_ERRORS = {
  invalidAccountId: 'INVALID_ACCOUNT_ID',
  invalidAssetType: 'INVALID_ASSET_TYPE',
  invalidIsin: 'INVALID_ISIN',
  invalidMetadata: 'INVALID_METADATA',
  invalidPositionId: 'INVALID_POSITION_ID',
  labelTooLong: 'LABEL_TOO_LONG',
  missingLabel: 'MISSING_LABEL',
  symbolTooLong: 'SYMBOL_TOO_LONG',
} as const;

export const DELETE_PORTFOLIO_POSITION_FORM_ERRORS = {
  invalidAccountId: 'INVALID_ACCOUNT_ID',
  invalidPositionId: 'INVALID_POSITION_ID',
} as const;

type CreatePortfolioAccountFormErrorCode =
  (typeof CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS)[keyof typeof CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS];

type UpdatePortfolioAccountFormErrorCode =
  (typeof UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS)[keyof typeof UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS];

type CreatePortfolioPositionFormErrorCode =
  (typeof CREATE_PORTFOLIO_POSITION_FORM_ERRORS)[keyof typeof CREATE_PORTFOLIO_POSITION_FORM_ERRORS];

type UpdatePortfolioPositionFormErrorCode =
  (typeof UPDATE_PORTFOLIO_POSITION_FORM_ERRORS)[keyof typeof UPDATE_PORTFOLIO_POSITION_FORM_ERRORS];

type DeletePortfolioPositionFormErrorCode =
  (typeof DELETE_PORTFOLIO_POSITION_FORM_ERRORS)[keyof typeof DELETE_PORTFOLIO_POSITION_FORM_ERRORS];

type CreatePortfolioAccountFormData = {
  institution?: string | undefined;
  kind: PortfolioAccountKind;
  name: string;
  openedAt: string;
  termDepositContract?: PortfolioTermDepositContractFormData | undefined;
};

type UpdatePortfolioAccountFormData = CreatePortfolioAccountFormData & {
  accountId: string;
};

export type PortfolioTermDepositContractFormData = {
  annualGrossRateBps: number;
  earlyWithdrawalTerms?: string | undefined;
  interestPaymentDetails?: string | undefined;
  interestPaymentFrequency: PortfolioTermDepositInterestPaymentFrequency;
  maturityDate: string;
  principalAmount: string;
};

type DeletePortfolioAccountFormData = {
  accountId: string;
  confirmationName: string;
};

type CreatePortfolioPositionFormData = {
  accountId: string;
  assetType: PortfolioPositionAssetType;
  bondCouponRate?: string | undefined;
  bondIssuer?: string | undefined;
  bondMaturityDate?: string | undefined;
  bondNominalValue?: string | undefined;
  cryptoCustody?: string | undefined;
  cryptoNetwork?: string | undefined;
  fundProvider?: string | undefined;
  fundShareClass?: string | undefined;
  isin?: string | undefined;
  label: string;
  scpiSharePrice?: string | undefined;
  scpiWithdrawalPrice?: string | undefined;
  symbol?: string | undefined;
};

type UpdatePortfolioPositionFormData = CreatePortfolioPositionFormData & {
  positionId: string;
};

const portfolioAccountFieldsBaseSchema = z.object({
  name: z.string().trim().min(1).max(MAX_PORTFOLIO_ACCOUNT_NAME_LENGTH),
  kind: z.enum(portfolioAccountKindValues),
  institution: z
    .string()
    .trim()
    .max(MAX_PORTFOLIO_ACCOUNT_INSTITUTION_LENGTH)
    .optional()
    .transform((value) => value || undefined),
  openedAt: requiredDateOnlySchema(),
  termDepositPrincipalAmount: optionalPositiveMoneyAmountSchema(),
  termDepositAnnualGrossRate: optionalPercentageRateSchema(),
  termDepositMaturityDate: optionalDateOnlySchema(),
  termDepositInterestPaymentFrequency: z
    .enum(portfolioTermDepositInterestPaymentFrequencyValues)
    .optional()
    .or(z.literal(''))
    .transform((value) => value || undefined),
  termDepositEarlyWithdrawalTerms: z
    .string()
    .trim()
    .max(MAX_PORTFOLIO_TERM_DEPOSIT_EARLY_WITHDRAWAL_TERMS_LENGTH)
    .optional()
    .transform((value) => value || undefined),
  termDepositInterestPaymentDetails: z
    .string()
    .trim()
    .max(MAX_PORTFOLIO_TERM_DEPOSIT_INTEREST_PAYMENT_DETAILS_LENGTH)
    .optional()
    .transform((value) => value || undefined),
});

function transformPortfolioAccountFields(data: PortfolioAccountFieldsData) {
  if (data.kind !== PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return {
      institution: data.institution,
      kind: data.kind,
      name: data.name,
      openedAt: data.openedAt,
    };
  }

  return {
    institution: data.institution,
    kind: data.kind,
    name: data.name,
    openedAt: data.openedAt,
    termDepositContract: {
      annualGrossRateBps: parsePercentageRateBasisPoints(
        data.termDepositAnnualGrossRate ?? '',
      ),
      earlyWithdrawalTerms: data.termDepositEarlyWithdrawalTerms,
      interestPaymentDetails: data.termDepositInterestPaymentDetails,
      interestPaymentFrequency:
        data.termDepositInterestPaymentFrequency ??
        PORTFOLIO_TERM_DEPOSIT_INTEREST_PAYMENT_FREQUENCIES.atMaturity,
      maturityDate: data.termDepositMaturityDate ?? '',
      principalAmount: data.termDepositPrincipalAmount ?? '',
    },
  };
}

type PortfolioAccountFieldsData = {
  institution?: string | undefined;
  kind: PortfolioAccountKind;
  name: string;
  openedAt: string;
  termDepositAnnualGrossRate?: string | undefined;
  termDepositEarlyWithdrawalTerms?: string | undefined;
  termDepositInterestPaymentDetails?: string | undefined;
  termDepositInterestPaymentFrequency?:
    | PortfolioTermDepositInterestPaymentFrequency
    | undefined;
  termDepositMaturityDate?: string | undefined;
  termDepositPrincipalAmount?: string | undefined;
};

const portfolioAccountFieldsSchema = portfolioAccountFieldsBaseSchema
  .superRefine(validateTermDepositFields)
  .transform(transformPortfolioAccountFields);

function validateTermDepositFields(
  data: PortfolioAccountFieldsData,
  context: z.core.$RefinementCtx<PortfolioAccountFieldsData>,
) {
  if (data.kind !== PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return;
  }

  validateRequiredTermDepositAmount(context, {
    message: 'REQUIRED_TERM_DEPOSIT_PRINCIPAL_AMOUNT',
    path: 'termDepositPrincipalAmount',
    value: data.termDepositPrincipalAmount,
  });
  validateRequiredTermDepositAmount(context, {
    message: 'REQUIRED_TERM_DEPOSIT_RATE',
    path: 'termDepositAnnualGrossRate',
    value: data.termDepositAnnualGrossRate,
  });
  validateRequiredTermDepositDate(data, context);
  validateRequiredTermDepositInterestPayment(data, context);
}

function validateRequiredTermDepositAmount(
  context: z.core.$RefinementCtx<PortfolioAccountFieldsData>,
  input: {
    message: string;
    path: keyof PortfolioAccountFieldsData;
    value?: string | undefined;
  },
) {
  if (!input.value) {
    context.addIssue({
      code: 'custom',
      path: [input.path],
      message: input.message,
    });
    return;
  }

  if (Number(input.value) <= 0) {
    context.addIssue({
      code: 'custom',
      path: [input.path],
      message: input.message.replace('REQUIRED', 'INVALID'),
    });
  }
}

function validateRequiredTermDepositDate(
  data: PortfolioAccountFieldsData,
  context: z.core.$RefinementCtx<PortfolioAccountFieldsData>,
) {
  if (!data.termDepositMaturityDate) {
    context.addIssue({
      code: 'custom',
      path: ['termDepositMaturityDate'],
      message: 'REQUIRED_TERM_DEPOSIT_MATURITY_DATE',
    });
    return;
  }

  if (data.openedAt && data.termDepositMaturityDate <= data.openedAt) {
    context.addIssue({
      code: 'custom',
      path: ['termDepositMaturityDate'],
      message: 'TERM_DEPOSIT_MATURITY_BEFORE_OPENING',
    });
  }
}

function validateRequiredTermDepositInterestPayment(
  data: PortfolioAccountFieldsData,
  context: z.core.$RefinementCtx<PortfolioAccountFieldsData>,
) {
  if (!data.termDepositInterestPaymentFrequency) {
    context.addIssue({
      code: 'custom',
      path: ['termDepositInterestPaymentFrequency'],
      message: 'REQUIRED_TERM_DEPOSIT_INTEREST_PAYMENT_FREQUENCY',
    });
    return;
  }

  if (
    data.termDepositInterestPaymentFrequency ===
      PORTFOLIO_TERM_DEPOSIT_INTEREST_PAYMENT_FREQUENCIES.other &&
    !data.termDepositInterestPaymentDetails
  ) {
    context.addIssue({
      code: 'custom',
      path: ['termDepositInterestPaymentDetails'],
      message: 'REQUIRED_TERM_DEPOSIT_INTEREST_PAYMENT_DETAILS',
    });
  }
}

const portfolioPositionFieldsSchema = z
  .object({
    label: z.string().trim().min(1).max(MAX_PORTFOLIO_POSITION_LABEL_LENGTH),
    assetType: z.enum(portfolioPositionAssetTypeValues),
    symbol: z
      .string()
      .trim()
      .max(MAX_PORTFOLIO_POSITION_SYMBOL_LENGTH)
      .optional()
      .transform((value) => value || undefined),
    isin: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/, 'INVALID_ISIN')
      .optional()
      .or(z.literal(''))
      .transform((value) => value || undefined),
    fundProvider: optionalPositionMetadataTextSchema(),
    fundShareClass: optionalPositionMetadataTextSchema(),
    scpiSharePrice: optionalPositiveMoneyAmountSchema(),
    scpiWithdrawalPrice: optionalPositiveMoneyAmountSchema(),
    bondIssuer: optionalPositionMetadataTextSchema(),
    bondNominalValue: optionalPositiveMoneyAmountSchema(),
    bondCouponRate: optionalPercentageRateSchema(),
    bondMaturityDate: optionalDateOnlySchema(),
    cryptoNetwork: optionalPositionMetadataTextSchema(),
    cryptoCustody: optionalPositionMetadataTextSchema(),
  })
  .superRefine((data, context) => {
    for (const field of getRequiredPortfolioPositionMetadataFields(
      data.assetType,
    )) {
      if (!data[field]) {
        context.addIssue({
          code: 'custom',
          path: [field],
          message: 'REQUIRED_POSITION_METADATA',
        });
      }
    }
  });

function optionalPositionMetadataTextSchema() {
  return z
    .string()
    .trim()
    .max(MAX_PORTFOLIO_POSITION_METADATA_TEXT_LENGTH)
    .optional()
    .transform((value) => value || undefined);
}

function optionalPositiveMoneyAmountSchema() {
  return z
    .string()
    .trim()
    .transform((value) => value.replace(',', '.'))
    .refine((value) => value === '' || /^\d+(?:\.\d{1,2})?$/.test(value))
    .optional()
    .transform((value) => value || undefined);
}

function optionalPercentageRateSchema() {
  return z
    .string()
    .trim()
    .transform((value) => value.replace(',', '.'))
    .refine((value) => value === '' || /^\d+(?:\.\d{1,4})?$/.test(value))
    .refine((value) => value === '' || Number(value) <= 100)
    .optional()
    .transform((value) => value || undefined);
}

function parsePercentageRateBasisPoints(value: string) {
  return Math.round(Number(value) * 100);
}

function optionalDateOnlySchema() {
  return z
    .string()
    .trim()
    .refine((value) => value === '' || isValidDateOnly(value))
    .optional()
    .transform((value) => value || undefined);
}

function requiredDateOnlySchema() {
  return z
    .string()
    .trim()
    .refine(isValidDateOnly)
    .refine(isDateOnlyOnOrBeforeToday, 'FUTURE_DATE');
}

function isValidDateOnly(value: string) {
  return isValidDateOnlyString(value);
}

/**
 * Parses and validates the portfolio-account creation form payload.
 */
export function parseCreatePortfolioAccountFormData(
  formData: FormData,
):
  | { ok: true; data: CreatePortfolioAccountFormData }
  | { code: CreatePortfolioAccountFormErrorCode; ok: false } {
  const result = portfolioAccountFieldsSchema.safeParse({
    name: getOptionalFormDataString(formData, 'name'),
    kind: getOptionalFormDataString(formData, 'kind'),
    institution: getOptionalFormDataString(formData, 'institution'),
    openedAt: getOptionalFormDataString(formData, 'openedAt'),
    termDepositPrincipalAmount: getOptionalFormDataString(
      formData,
      'termDepositPrincipalAmount',
    ),
    termDepositAnnualGrossRate: getOptionalFormDataString(
      formData,
      'termDepositAnnualGrossRate',
    ),
    termDepositMaturityDate: getOptionalFormDataString(
      formData,
      'termDepositMaturityDate',
    ),
    termDepositInterestPaymentFrequency: getOptionalFormDataString(
      formData,
      'termDepositInterestPaymentFrequency',
    ),
    termDepositInterestPaymentDetails: getOptionalFormDataString(
      formData,
      'termDepositInterestPaymentDetails',
    ),
    termDepositEarlyWithdrawalTerms: getOptionalFormDataString(
      formData,
      'termDepositEarlyWithdrawalTerms',
    ),
  });

  if (result.success) {
    return { ok: true, data: result.data };
  }

  return mapCreatePortfolioAccountFormError(result.error.issues[0]);
}

/**
 * Parses and validates the portfolio-account update form payload.
 */
export function parseUpdatePortfolioAccountFormData(
  formData: FormData,
):
  | { ok: true; data: UpdatePortfolioAccountFormData }
  | { code: UpdatePortfolioAccountFormErrorCode; ok: false } {
  const accountId =
    getOptionalFormDataString(formData, 'accountId')?.trim() ?? '';

  if (!accountId) {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidAccountId,
    };
  }

  const result = portfolioAccountFieldsSchema.safeParse({
    name: getOptionalFormDataString(formData, 'name'),
    kind: getOptionalFormDataString(formData, 'kind'),
    institution: getOptionalFormDataString(formData, 'institution'),
    openedAt: getOptionalFormDataString(formData, 'openedAt'),
    termDepositPrincipalAmount: getOptionalFormDataString(
      formData,
      'termDepositPrincipalAmount',
    ),
    termDepositAnnualGrossRate: getOptionalFormDataString(
      formData,
      'termDepositAnnualGrossRate',
    ),
    termDepositMaturityDate: getOptionalFormDataString(
      formData,
      'termDepositMaturityDate',
    ),
    termDepositInterestPaymentFrequency: getOptionalFormDataString(
      formData,
      'termDepositInterestPaymentFrequency',
    ),
    termDepositInterestPaymentDetails: getOptionalFormDataString(
      formData,
      'termDepositInterestPaymentDetails',
    ),
    termDepositEarlyWithdrawalTerms: getOptionalFormDataString(
      formData,
      'termDepositEarlyWithdrawalTerms',
    ),
  });

  if (result.success) {
    return {
      ok: true,
      data: {
        accountId,
        ...result.data,
      },
    };
  }

  return mapUpdatePortfolioAccountFormError(result.error.issues[0]);
}

/**
 * Parses and validates the portfolio-account archive payload.
 */
export function parseArchivePortfolioAccountFormData(formData: FormData):
  | { ok: true; data: { accountId: string } }
  | {
      code: typeof ARCHIVE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidAccountId;
      ok: false;
    } {
  const accountId =
    getOptionalFormDataString(formData, 'accountId')?.trim() ?? '';

  if (!accountId) {
    return {
      ok: false,
      code: ARCHIVE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidAccountId,
    };
  }

  return {
    ok: true,
    data: { accountId },
  };
}

/**
 * Parses and validates the portfolio-account restore payload.
 */
export function parseRestorePortfolioAccountFormData(formData: FormData):
  | { ok: true; data: { accountId: string } }
  | {
      code: typeof RESTORE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidAccountId;
      ok: false;
    } {
  return parseArchivePortfolioAccountFormData(formData);
}

/**
 * Parses and validates the permanent portfolio-account deletion payload.
 */
export function parseDeletePortfolioAccountFormData(formData: FormData):
  | { ok: true; data: DeletePortfolioAccountFormData }
  | {
      code: typeof DELETE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidAccountId;
      ok: false;
    } {
  const accountPayload = parseArchivePortfolioAccountFormData(formData);

  if (!accountPayload.ok) {
    return accountPayload;
  }

  return {
    ok: true,
    data: {
      ...accountPayload.data,
      confirmationName:
        getOptionalFormDataString(formData, 'confirmationName')?.trim() ?? '',
    },
  };
}

/**
 * Parses and validates the manual portfolio-position creation payload.
 */
export function parseCreatePortfolioPositionFormData(
  formData: FormData,
):
  | { ok: true; data: CreatePortfolioPositionFormData }
  | { code: CreatePortfolioPositionFormErrorCode; ok: false } {
  const accountId =
    getOptionalFormDataString(formData, 'accountId')?.trim() ?? '';

  if (!accountId) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidAccountId,
    };
  }

  const result = portfolioPositionFieldsSchema.safeParse({
    label: getOptionalFormDataString(formData, 'label'),
    assetType: getOptionalFormDataString(formData, 'assetType'),
    bondCouponRate: getOptionalFormDataString(formData, 'bondCouponRate'),
    bondIssuer: getOptionalFormDataString(formData, 'bondIssuer'),
    bondMaturityDate: getOptionalFormDataString(formData, 'bondMaturityDate'),
    bondNominalValue: getOptionalFormDataString(formData, 'bondNominalValue'),
    cryptoCustody: getOptionalFormDataString(formData, 'cryptoCustody'),
    cryptoNetwork: getOptionalFormDataString(formData, 'cryptoNetwork'),
    fundProvider: getOptionalFormDataString(formData, 'fundProvider'),
    fundShareClass: getOptionalFormDataString(formData, 'fundShareClass'),
    symbol: getOptionalFormDataString(formData, 'symbol'),
    isin: getOptionalFormDataString(formData, 'isin'),
    scpiSharePrice: getOptionalFormDataString(formData, 'scpiSharePrice'),
    scpiWithdrawalPrice: getOptionalFormDataString(
      formData,
      'scpiWithdrawalPrice',
    ),
  });

  if (result.success) {
    return {
      ok: true,
      data: {
        accountId,
        ...omitEmptyPositionMetadata(result.data),
      },
    };
  }

  return mapCreatePortfolioPositionFormError(result.error.issues[0]);
}

/**
 * Parses and validates the manual portfolio-position update payload.
 */
export function parseUpdatePortfolioPositionFormData(
  formData: FormData,
):
  | { ok: true; data: UpdatePortfolioPositionFormData }
  | { code: UpdatePortfolioPositionFormErrorCode; ok: false } {
  const accountId =
    getOptionalFormDataString(formData, 'accountId')?.trim() ?? '';
  const positionId =
    getOptionalFormDataString(formData, 'positionId')?.trim() ?? '';

  if (!accountId) {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidAccountId,
    };
  }

  if (!positionId) {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidPositionId,
    };
  }

  const result = portfolioPositionFieldsSchema.safeParse({
    label: getOptionalFormDataString(formData, 'label'),
    assetType: getOptionalFormDataString(formData, 'assetType'),
    bondCouponRate: getOptionalFormDataString(formData, 'bondCouponRate'),
    bondIssuer: getOptionalFormDataString(formData, 'bondIssuer'),
    bondMaturityDate: getOptionalFormDataString(formData, 'bondMaturityDate'),
    bondNominalValue: getOptionalFormDataString(formData, 'bondNominalValue'),
    cryptoCustody: getOptionalFormDataString(formData, 'cryptoCustody'),
    cryptoNetwork: getOptionalFormDataString(formData, 'cryptoNetwork'),
    fundProvider: getOptionalFormDataString(formData, 'fundProvider'),
    fundShareClass: getOptionalFormDataString(formData, 'fundShareClass'),
    symbol: getOptionalFormDataString(formData, 'symbol'),
    isin: getOptionalFormDataString(formData, 'isin'),
    scpiSharePrice: getOptionalFormDataString(formData, 'scpiSharePrice'),
    scpiWithdrawalPrice: getOptionalFormDataString(
      formData,
      'scpiWithdrawalPrice',
    ),
  });

  if (result.success) {
    return {
      ok: true,
      data: {
        accountId,
        positionId,
        ...omitEmptyPositionMetadata(result.data),
      },
    };
  }

  return mapUpdatePortfolioPositionFormError(result.error.issues[0]);
}

function omitEmptyPositionMetadata(
  data: z.infer<typeof portfolioPositionFieldsSchema>,
) {
  const {
    bondCouponRate,
    bondIssuer,
    bondMaturityDate,
    bondNominalValue,
    cryptoCustody,
    cryptoNetwork,
    fundProvider,
    fundShareClass,
    scpiSharePrice,
    scpiWithdrawalPrice,
    ...commonData
  } = data;

  return {
    ...commonData,
    ...(bondCouponRate ? { bondCouponRate } : {}),
    ...(bondIssuer ? { bondIssuer } : {}),
    ...(bondMaturityDate ? { bondMaturityDate } : {}),
    ...(bondNominalValue ? { bondNominalValue } : {}),
    ...(cryptoCustody ? { cryptoCustody } : {}),
    ...(cryptoNetwork ? { cryptoNetwork } : {}),
    ...(fundProvider ? { fundProvider } : {}),
    ...(fundShareClass ? { fundShareClass } : {}),
    ...(scpiSharePrice ? { scpiSharePrice } : {}),
    ...(scpiWithdrawalPrice ? { scpiWithdrawalPrice } : {}),
  };
}

/**
 * Parses and validates the manual portfolio-position deletion payload.
 */
export function parseDeletePortfolioPositionFormData(
  formData: FormData,
):
  | { ok: true; data: { accountId: string; positionId: string } }
  | { code: DeletePortfolioPositionFormErrorCode; ok: false } {
  const accountId =
    getOptionalFormDataString(formData, 'accountId')?.trim() ?? '';
  const positionId =
    getOptionalFormDataString(formData, 'positionId')?.trim() ?? '';

  if (!accountId) {
    return {
      ok: false,
      code: DELETE_PORTFOLIO_POSITION_FORM_ERRORS.invalidAccountId,
    };
  }

  if (!positionId) {
    return {
      ok: false,
      code: DELETE_PORTFOLIO_POSITION_FORM_ERRORS.invalidPositionId,
    };
  }

  return {
    ok: true,
    data: { accountId, positionId },
  };
}

const CREATE_PORTFOLIO_ACCOUNT_FORM_ERROR_BY_PATH: Partial<
  Record<string, CreatePortfolioAccountFormErrorCode>
> = {
  institution: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.institutionTooLong,
  kind: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidKind,
  termDepositAnnualGrossRate:
    CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidTermDepositRate,
  termDepositEarlyWithdrawalTerms:
    CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidTermDepositEarlyWithdrawalTerms,
  termDepositInterestPaymentFrequency:
    CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidTermDepositInterestPaymentFrequency,
  termDepositInterestPaymentDetails:
    CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidTermDepositInterestPaymentDetails,
  termDepositMaturityDate:
    CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidTermDepositMaturityDate,
  termDepositPrincipalAmount:
    CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidTermDepositPrincipalAmount,
};

const UPDATE_PORTFOLIO_ACCOUNT_FORM_ERROR_BY_PATH: Partial<
  Record<string, UpdatePortfolioAccountFormErrorCode>
> = {
  institution: UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.institutionTooLong,
  kind: UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidKind,
  termDepositAnnualGrossRate:
    UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidTermDepositRate,
  termDepositEarlyWithdrawalTerms:
    UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidTermDepositEarlyWithdrawalTerms,
  termDepositInterestPaymentFrequency:
    UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidTermDepositInterestPaymentFrequency,
  termDepositInterestPaymentDetails:
    UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidTermDepositInterestPaymentDetails,
  termDepositMaturityDate:
    UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidTermDepositMaturityDate,
  termDepositPrincipalAmount:
    UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidTermDepositPrincipalAmount,
};

function getMappedPortfolioAccountFormErrorCode<TCode extends string>(
  issue: z.core.$ZodIssue | undefined,
  codesByPath: Partial<Record<string, TCode>>,
) {
  const path = issue?.path[0];

  return typeof path === 'string' ? codesByPath[path] : undefined;
}

/**
 * Maps the first account-creation zod issue to a stable UI-facing error code.
 */
function mapCreatePortfolioAccountFormError(
  issue: z.core.$ZodIssue | undefined,
): { code: CreatePortfolioAccountFormErrorCode; ok: false } {
  if (issue?.path[0] === 'name' && issue.code === 'too_big') {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.nameTooLong,
    };
  }

  if (issue?.path[0] === 'openedAt') {
    if (issue.message === 'FUTURE_DATE') {
      return {
        ok: false,
        code: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.futureOpenedAt,
      };
    }

    return {
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidOpenedAt,
    };
  }

  if (
    issue?.path[0] === 'termDepositMaturityDate' &&
    issue.message === 'TERM_DEPOSIT_MATURITY_BEFORE_OPENING'
  ) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidTermDepositMaturityBeforeOpening,
    };
  }

  const code = getMappedPortfolioAccountFormErrorCode(
    issue,
    CREATE_PORTFOLIO_ACCOUNT_FORM_ERROR_BY_PATH,
  );

  if (code) {
    return { ok: false, code };
  }

  return {
    ok: false,
    code: CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.missingName,
  };
}

/**
 * Maps the first account-update zod issue to a stable UI-facing error code.
 */
function mapUpdatePortfolioAccountFormError(
  issue: z.core.$ZodIssue | undefined,
): { code: UpdatePortfolioAccountFormErrorCode; ok: false } {
  if (issue?.path[0] === 'name' && issue.code === 'too_big') {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.nameTooLong,
    };
  }

  if (issue?.path[0] === 'openedAt') {
    if (issue.message === 'FUTURE_DATE') {
      return {
        ok: false,
        code: UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.futureOpenedAt,
      };
    }

    return {
      ok: false,
      code: UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidOpenedAt,
    };
  }

  if (
    issue?.path[0] === 'termDepositMaturityDate' &&
    issue.message === 'TERM_DEPOSIT_MATURITY_BEFORE_OPENING'
  ) {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidTermDepositMaturityBeforeOpening,
    };
  }

  const code = getMappedPortfolioAccountFormErrorCode(
    issue,
    UPDATE_PORTFOLIO_ACCOUNT_FORM_ERROR_BY_PATH,
  );

  if (code) {
    return { ok: false, code };
  }

  return {
    ok: false,
    code: UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.missingName,
  };
}

/**
 * Maps the first position-creation zod issue to a stable UI-facing error code.
 */
function mapCreatePortfolioPositionFormError(
  issue: z.core.$ZodIssue | undefined,
): { code: CreatePortfolioPositionFormErrorCode; ok: false } {
  if (issue?.path[0] === 'label' && issue.code === 'too_big') {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_FORM_ERRORS.labelTooLong,
    };
  }

  if (issue?.path[0] === 'assetType') {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidAssetType,
    };
  }

  if (issue?.path[0] === 'symbol') {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_FORM_ERRORS.symbolTooLong,
    };
  }

  if (issue?.path[0] === 'isin') {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidIsin,
    };
  }

  if (isPositionMetadataIssuePath(issue?.path[0])) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidMetadata,
    };
  }

  return {
    ok: false,
    code: CREATE_PORTFOLIO_POSITION_FORM_ERRORS.missingLabel,
  };
}

/**
 * Maps the first position-update zod issue to a stable UI-facing error code.
 */
function mapUpdatePortfolioPositionFormError(
  issue: z.core.$ZodIssue | undefined,
): { code: UpdatePortfolioPositionFormErrorCode; ok: false } {
  if (issue?.path[0] === 'label' && issue.code === 'too_big') {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.labelTooLong,
    };
  }

  if (issue?.path[0] === 'assetType') {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidAssetType,
    };
  }

  if (issue?.path[0] === 'symbol') {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.symbolTooLong,
    };
  }

  if (issue?.path[0] === 'isin') {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidIsin,
    };
  }

  if (isPositionMetadataIssuePath(issue?.path[0])) {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidMetadata,
    };
  }

  return {
    ok: false,
    code: UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.missingLabel,
  };
}

function isPositionMetadataIssuePath(path: unknown) {
  return (
    path === 'bondCouponRate' ||
    path === 'bondIssuer' ||
    path === 'bondMaturityDate' ||
    path === 'bondNominalValue' ||
    path === 'cryptoCustody' ||
    path === 'cryptoNetwork' ||
    path === 'fundProvider' ||
    path === 'fundShareClass' ||
    path === 'scpiSharePrice' ||
    path === 'scpiWithdrawalPrice'
  );
}
