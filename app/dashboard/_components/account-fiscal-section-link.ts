/**
 * @fileoverview Dashboard navigation helpers for account fiscal anchors.
 */

type AccountFiscalAction = {
  href: string;
  label: string;
};

/**
 * Routes an account fiscal anchor through the direct fiscal section.
 *
 * @param href Existing account or settings destination.
 * @returns The fiscal-section URL for account tax anchors, otherwise href.
 */
export function getAccountFiscalSectionHref(href: string | null) {
  if (!href?.startsWith('/accounts/') || !href.includes('#')) {
    return href;
  }

  const [route, anchor] = href.split('#', 2);

  return route && anchor ? `${route}?tab=fiscal#${anchor}` : href;
}

/**
 * Routes every account-tax action through the fiscal section without changing
 * its visible label or any non-account destination.
 *
 * @param actions Tax-completion actions prepared by the tax diagnostics.
 * @returns Presentation-ready actions with fiscal account destinations.
 */
export function getAccountFiscalSectionActions(
  actions: readonly AccountFiscalAction[],
) {
  return actions.map((action) => ({
    ...action,
    href: getAccountFiscalSectionHref(action.href) ?? action.href,
  }));
}
