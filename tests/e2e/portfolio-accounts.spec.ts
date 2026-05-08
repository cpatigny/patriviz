import { expect, test, type BrowserContext, type Page } from '@playwright/test';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '../../lib/constants/portfolio';
import { APP_ROUTES, getAccountRoute } from '../../lib/constants/routes';
import type { UserRole } from '../../lib/types/auth';
import {
  resetTestAuthState,
  seedAuthenticatedSession,
  seedPortfolioAccount,
  seedPortfolioPosition,
  seedPortfolioTransaction,
  seedPortfolioValuationSnapshot,
  seedUser,
  sessionCookieName,
  testBaseUrl,
} from '../support/test-auth-db';
test.beforeEach(async () => {
  await resetTestAuthState();
});

async function signInWithSeededSession(
  context: BrowserContext,
  input: { email: string; name?: string; role?: UserRole },
) {
  const seededSession = await seedAuthenticatedSession(input);

  await context.addCookies([
    {
      name: sessionCookieName,
      value: seededSession.sessionToken,
      url: testBaseUrl,
      httpOnly: true,
      sameSite: 'Lax',
    },
  ]);

  return seededSession;
}

async function openAccountDetailTab(
  page: Page,
  tabName: 'Opérations' | 'Positions' | 'Valorisations',
) {
  await page.getByRole('tab', { name: new RegExp(`^${tabName}`) }).click();
}
test('authenticated users can create a portfolio account from the accounts page', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });

  await page.goto(APP_ROUTES.accounts);

  await expect(
    page.getByRole('heading', { level: 1, name: 'Comptes d’investissement' }),
  ).toBeVisible();
  await expect(
    page.getByText('Aucun compte créé pour le moment'),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Ajouter un compte' }).first().click();
  await page.getByLabel('Nom du compte').fill('PEA principal');
  await page.getByLabel('Établissement').fill('Boursobank');
  await page.getByRole('button', { name: 'Ajouter' }).click();

  await expect(page.getByText('PEA ajouté : PEA principal.')).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: 'PEA principal' }),
  ).toBeVisible();
  await expect(page.getByText('Boursobank')).toBeVisible();
  await expect(
    page.getByRole('main').getByText('PEA', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Voir le compte' }),
  ).toBeVisible();
});

test('authenticated users can add a manual position from an account detail page', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA principal',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Positions');

  await expect(
    page.getByRole('heading', { level: 1, name: 'PEA principal' }),
  ).toBeVisible();
  await expect(
    page.getByText('Aucune position suivie pour le moment'),
  ).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Suivies 0' })).toBeVisible();

  await page
    .getByRole('button', { name: 'Ajouter une position' })
    .first()
    .click();
  await page.getByLabel('Nom de la position').fill('Air Liquide');
  await page.getByLabel('Symbole').fill('AI');
  await page.getByLabel('ISIN').fill('FR0000120073');
  await page.getByRole('button', { name: 'Ajouter' }).click();

  await expect(page.getByText('Position ajoutée : Air Liquide.')).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'Air Liquide', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'ETF', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'AI', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'FR0000120073', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: '0 parts', exact: true }),
  ).toBeVisible();
});

test('valuation tab explains that positions are required before valuation', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'position-required@example.com',
    name: 'Position Required',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA vide',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Valorisations');

  await expect(
    page.getByRole('heading', { name: "Ajoutez d'abord une position" }),
  ).toBeVisible();
  await expect(
    page.getByText(
      'Une valorisation doit être rattachée à une position suivie.',
    ),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Ajouter des valorisations' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Ajouter une position' }).first(),
  ).toBeVisible();
});

test('authenticated users can edit a manual position from an account detail page', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA principal',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  await seedPortfolioPosition({
    accountId: account.id,
    label: 'Air Liquide',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    symbol: 'AI',
    isin: 'FR0000120073',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Positions');

  await page
    .getByRole('button', { name: 'Ouvrir les actions pour Air Liquide' })
    .click();
  await page.getByRole('menuitem', { name: 'Modifier' }).click();
  await page.getByLabel('Nom de la position').fill('Amundi World');
  await page.getByLabel('Symbole').fill('CW8');
  await page.getByLabel('ISIN').fill('LU1681043599');
  await page.getByRole('button', { name: 'Enregistrer' }).click();

  await expect(
    page.getByText('Position mise à jour : Amundi World.'),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'Amundi World', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'CW8', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'LU1681043599', exact: true }),
  ).toBeVisible();
});

test('position type is locked in the edit form once history exists', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'locked-position-type@example.com',
    name: 'Locked Position Type',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA principal',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  const position = await seedPortfolioPosition({
    accountId: account.id,
    label: 'Air Liquide',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    symbol: 'AI',
    isin: 'FR0000120073',
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    amount: '100.00',
    assetLabel: position.label,
    assetType: position.assetType,
    executedAt: new Date('2026-01-15T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.buy,
    portfolioPositionId: position.id,
    quantity: '1.00000000',
    unitPrice: '100.00000000',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Positions');

  await page
    .getByRole('button', { name: 'Ouvrir les actions pour Air Liquide' })
    .click();
  await page.getByRole('menuitem', { name: 'Modifier' }).click();

  const dialog = page.getByRole('dialog', { name: 'Modifier la position' });
  await expect(
    dialog.getByRole('combobox', { name: 'Type de position' }),
  ).toBeDisabled();
  await expect(
    dialog.getByText(
      'Type verrouillé après ajout d’un historique pour préserver la cohérence des opérations et valorisations.',
    ),
  ).toBeVisible();
});

test('authenticated users can delete a manual position from an account detail page', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA principal',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
  });
  await seedPortfolioPosition({
    accountId: account.id,
    label: 'Air Liquide',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Positions');

  await page
    .getByRole('button', { name: 'Ouvrir les actions pour Air Liquide' })
    .click();
  await page.getByRole('menuitem', { name: 'Supprimer' }).click();
  await page.getByRole('button', { name: 'Confirmer' }).click();

  await expect(
    page.getByText('Aucune position suivie pour le moment'),
  ).toBeVisible();
});

test('position delete dialog blocks confirmation when history exists', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'linked-history@example.com',
    name: 'Linked History',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA principal',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
  });
  const position = await seedPortfolioPosition({
    accountId: account.id,
    label: 'Air Liquide',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    amount: '100.00',
    assetLabel: position.label,
    assetType: position.assetType,
    executedAt: new Date('2026-01-15T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.buy,
    portfolioPositionId: position.id,
    quantity: '1.00000000',
    unitPrice: '100.00000000',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Positions');

  await page
    .getByRole('button', { name: 'Ouvrir les actions pour Air Liquide' })
    .click();
  await page.getByRole('menuitem', { name: 'Supprimer' }).click();

  await expect(page.getByText('Suppression impossible')).toBeVisible();
  await expect(
    page.getByText(
      'Supprimez d’abord les opérations et valorisations liées à cette position.',
    ),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Confirmer' })).toBeDisabled();
});

test('authenticated users can archive and restore a position from an account detail page', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA principal',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  const position = await seedPortfolioPosition({
    accountId: account.id,
    label: 'Air Liquide',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    symbol: 'AI',
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    amount: '0.00',
    description: 'Position déjà détenue',
    executedAt: new Date('2026-04-01T00:00:00.000Z'),
    portfolioPositionId: position.id,
    assetLabel: position.label,
    assetType: position.assetType,
    quantity: '10.00000000',
  });
  await seedPortfolioValuationSnapshot({
    positionId: position.id,
    valuedAt: new Date('2026-04-02T00:00:00.000Z'),
    value: '1200.00',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Positions');

  const row = page.getByRole('row').filter({ hasText: 'Air Liquide' });
  await row
    .getByRole('button', { name: 'Ouvrir les actions pour Air Liquide' })
    .click();
  await page.getByRole('menuitem', { name: 'Archiver' }).click();
  await page.getByRole('button', { name: 'Confirmer' }).click();

  await expect(
    page.getByText('Position archivée : Air Liquide.'),
  ).toBeVisible();
  await expect(row).toHaveCount(0);

  await openAccountDetailTab(page, 'Opérations');
  const operationsPanel = page.getByRole('tabpanel', { name: 'Opérations' });
  await expect(page.getByText('Position déjà détenue')).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Ouvrir les actions pour ouverture/i }),
  ).toHaveCount(0);
  await expect(
    operationsPanel
      .locator('table')
      .getByText('Position archivée', { exact: true })
      .first(),
  ).toBeVisible();

  await openAccountDetailTab(page, 'Valorisations');
  await expect(
    page
      .locator('[data-slot="tabs-content"]:not([hidden])')
      .getByText('Air Liquide', { exact: true })
      .first(),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Ouvrir les actions pour Air Liquide/i }),
  ).toHaveCount(0);
  await expect(
    page
      .locator('[data-slot="tabs-content"]:not([hidden])')
      .getByText('Position archivée', { exact: true })
      .first(),
  ).toBeVisible();

  await openAccountDetailTab(page, 'Positions');
  await page.getByRole('tab', { name: /Archiv/ }).click();
  await expect(page.getByRole('button', { name: 'Restaurer' })).toBeVisible();

  await page.getByRole('button', { name: 'Restaurer' }).click();

  await expect(
    page.getByText('Position restaurée : Air Liquide.'),
  ).toBeVisible();
  await page.getByRole('tab', { name: /Suivies/ }).click();
  await expect(
    page.getByRole('row').filter({ hasText: 'Air Liquide' }),
  ).toBeVisible();
});

test('authenticated users can edit an investment account from the detail page', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA principal',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });

  await page.goto(getAccountRoute(account.id));

  await page.getByRole('button', { name: 'Modifier le compte' }).click();
  await page.getByLabel('Nom du compte').fill('PEA long terme');
  await page.getByLabel('Établissement').fill('Fortuneo');
  await page.getByRole('button', { name: 'Enregistrer' }).click();

  await expect(
    page.getByText('Compte mis à jour : PEA long terme.'),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 1, name: 'PEA long terme' }),
  ).toBeVisible();
  await expect(page.getByText('Fortuneo')).toBeVisible();
});

test('account type cannot be changed once linked data exists', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'locked-account-type@example.com',
    name: 'Locked Account Type',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA principal',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  await seedPortfolioPosition({
    accountId: account.id,
    label: 'CW8',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    isin: 'LU1681043599',
    symbol: 'CW8',
  });

  await page.goto(getAccountRoute(account.id));

  await page.getByRole('button', { name: 'Modifier le compte' }).click();
  const dialog = page.getByRole('dialog', { name: 'Modifier le compte' });
  await dialog.getByRole('combobox').click();
  await page.getByRole('option', { name: 'CTO' }).click();
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();

  await expect(
    dialog.getByText(
      'Le type du compte ne peut plus être modifié car des données y sont déjà enregistrées',
    ),
  ).toBeVisible();
  await dialog.getByRole('button', { name: 'Annuler' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'PEA principal' }),
  ).toBeVisible();
});

test('authenticated users can archive an investment account from the detail page', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA principal',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });

  await page.goto(getAccountRoute(account.id));

  await page.getByRole('button', { name: 'Archiver' }).click();
  await page.getByRole('button', { name: 'Confirmer' }).click();

  await expect(page).toHaveURL(new RegExp(`${APP_ROUTES.accounts}$`));
  await expect(
    page.getByRole('button', { name: 'Ajouter un compte' }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: 'PEA principal' }),
  ).toHaveCount(0);
});

test('authenticated users can browse and restore archived investment accounts', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });
  await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA actif',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO archivé',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Interactive Brokers',
    isArchived: true,
  });

  await page.goto(APP_ROUTES.accounts);

  await expect(
    page.getByRole('heading', { level: 2, name: 'PEA actif' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: 'CTO archivé' }),
  ).toHaveCount(0);

  await page.getByRole('tab', { name: /Archivés/ }).click();

  await expect(page).toHaveURL(/status=archived/);
  await expect(
    page.getByRole('heading', { level: 2, name: 'CTO archivé' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: 'PEA actif' }),
  ).toHaveCount(0);

  await page.getByRole('button', { name: 'Restaurer' }).click();

  await expect(page.getByText('Compte restauré.')).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: 'CTO archivé' }),
  ).toHaveCount(0);

  await page.getByRole('tab', { name: /Actifs/ }).click();

  await expect(
    page.getByRole('heading', { level: 2, name: 'CTO archivé' }),
  ).toBeVisible();
});

test('authenticated users can permanently delete empty archived investment accounts', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });
  await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Compte créé par erreur',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Interactive Brokers',
    isArchived: true,
  });

  await page.goto(`${APP_ROUTES.accounts}?status=archived`);

  await expect(
    page.getByRole('heading', { level: 2, name: 'Compte créé par erreur' }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Supprimer définitivement' }).click();
  await page.getByLabel('Nom du compte').fill('Compte créé par erreur');
  await page.getByRole('button', { name: 'Supprimer' }).click();

  await expect(page.getByText('Compte supprimé définitivement.')).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: 'Compte créé par erreur' }),
  ).toHaveCount(0);
});

test('archived investment accounts with data cannot be permanently deleted', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA historique',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
    isArchived: true,
  });
  await seedPortfolioPosition({
    accountId: account.id,
    label: 'CW8',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    isin: 'LU1681043599',
    symbol: 'CW8',
  });

  await page.goto(`${APP_ROUTES.accounts}?status=archived`);

  await expect(
    page.getByText(
      'Ce compte contient des positions, opérations ou valorisations.',
    ),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Supprimer définitivement' }),
  ).toBeDisabled();
  await expect(
    page.getByRole('heading', { level: 2, name: 'PEA historique' }),
  ).toBeVisible();
});

test('archived account detail pages are read-only until restored', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA archivé',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
    isArchived: true,
  });
  const position = await seedPortfolioPosition({
    accountId: account.id,
    label: 'CW8',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    isin: 'LU1681043599',
    symbol: 'CW8',
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    amount: '0.00',
    description: 'Position déjà détenue',
    executedAt: new Date('2025-12-01T00:00:00.000Z'),
    portfolioPositionId: position.id,
    assetLabel: position.label,
    assetType: position.assetType,
    ...(position.symbol ? { assetSymbol: position.symbol } : {}),
    ...(position.isin ? { assetIsin: position.isin } : {}),
    quantity: '3.00000000',
  });
  await seedPortfolioValuationSnapshot({
    positionId: position.id,
    valuedAt: new Date('2025-12-15T00:00:00.000Z'),
    value: '1200.00',
  });

  await page.goto(getAccountRoute(account.id));

  await expect(
    page.getByRole('heading', { level: 1, name: 'PEA archivé' }),
  ).toBeVisible();
  await expect(page.getByText('Compte archivé')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Restaurer' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Archiver' })).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Modifier le compte' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Ajouter une position' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Ajouter une opération' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Ajouter des valorisations' }),
  ).toHaveCount(0);
  await expect(page.getByRole('cell', { name: 'CW8' }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Restaurer' }).click();

  await expect(page.getByText('Compte restauré.')).toBeVisible();
  await expect(page.getByText('Compte archivé')).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Modifier le compte' }),
  ).toBeVisible();
});

test('users cannot access another profile account detail page', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });
  const stranger = await seedUser({
    email: 'stranger@example.com',
    name: 'Stranger',
  });
  const strangerAccount = await seedPortfolioAccount({
    profileId: stranger.profileId,
    name: 'CTO privé',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Interactive Brokers',
  });

  await page.goto(getAccountRoute(strangerAccount.id));

  await expect(page.getByText('404', { exact: true })).toBeVisible();
  await expect(page.getByText('Page non trouvée')).toBeVisible();
});

test('account detail pages list existing manual positions', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA principal',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  const position = await seedPortfolioPosition({
    accountId: account.id,
    label: 'CW8',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    isin: 'LU1681043599',
    symbol: 'CW8',
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    amount: '0.00',
    description: 'Position déjà détenue',
    executedAt: new Date('2025-12-01T00:00:00.000Z'),
    portfolioPositionId: position.id,
    assetLabel: position.label,
    assetType: position.assetType,
    ...(position.symbol ? { assetSymbol: position.symbol } : {}),
    ...(position.isin ? { assetIsin: position.isin } : {}),
    quantity: '3.00000000',
  });
  await seedPortfolioValuationSnapshot({
    positionId: position.id,
    valuedAt: new Date('2025-12-15T00:00:00.000Z'),
    value: '1200.00',
  });
  await page.goto(getAccountRoute(account.id));

  const row = page.getByRole('row').filter({
    has: page.getByRole('cell', { name: 'CW8', exact: true }).nth(1),
  });

  await expect(row).toContainText('CW8');
  await expect(row).toContainText('ETF');
  await expect(row).toContainText('LU1681043599');
  await expect(row).toContainText('3');
  await expect(row).toContainText('1 200,00 €');
  await expect(row).toContainText('15/12/2025');
});
