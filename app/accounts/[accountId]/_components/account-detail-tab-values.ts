const ACCOUNT_DETAIL_TAB_VALUES = {
  positions: 'positions',
  transactions: 'transactions',
  valuations: 'valuations',
} as const;

type AccountDetailTabValue =
  (typeof ACCOUNT_DETAIL_TAB_VALUES)[keyof typeof ACCOUNT_DETAIL_TAB_VALUES];

export { ACCOUNT_DETAIL_TAB_VALUES, type AccountDetailTabValue };
