import { expect, test } from '@playwright/test';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TAX_EXIT_MODES,
  PORTFOLIO_TRANSACTION_KINDS,
  getAccountRoute,
  signInWithSeededSession,
  seedPortfolioAccount,
  seedPortfolioPosition,
  seedPortfolioTransaction,
  seedPortfolioValuationSnapshot,
  updateProfileTaxHouseholdStatus,
} from './portfolio-accounts-helpers';
import {
  applyPendingTaxImport,
  fillTaxImportFileName,
  openFirstAccountFiscalDetails,
  prepareTaxImport,
  reloadAndOpenTaxImportPanel,
  resetPortfolioTaxE2EState,
} from './portfolio-tax-helpers';

test.beforeEach(async () => {
  await resetPortfolioTaxE2EState();
});

test('crypto fiscal import can be staged, reviewed and applied from an account', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'crypto-tax-import-e2e@example.com',
    name: 'Crypto Tax Import E2E',
  });
  const cryptoAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Crypto import fiscal E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    institution: 'Ledger',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });
  const cryptoPosition = await seedPortfolioPosition({
    accountId: cryptoAccount.id,
    label: 'Bitcoin import fiscal',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto,
  });

  await seedPortfolioValuationSnapshot({
    positionId: cryptoPosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '1500.00',
  });

  await page.goto(`${getAccountRoute(cryptoAccount.id)}?tab=fiscal`);

  await expect(
    page.getByRole('heading', {
      name: 'Importer un historique fiscal crypto',
    }),
  ).toBeVisible();
  await fillTaxImportFileName(page, 'crypto-e2e.csv');
  await expect(page.getByText('À quoi sert cet import ?')).toBeVisible();
  await expect(
    page.getByText(/Ce n.est pas un import de valorisations/i),
  ).toBeVisible();
  await expect(
    page.getByText(/aucune donnée fiscale n.est appliquée/i),
  ).toBeVisible();
  await expect(page.getByText('Format attendu et exemple')).toBeVisible();
  await page
    .getByLabel(/CSV crypto/)
    .fill(
      [
        'date;type;montant;frais;note',
        '2026-05-12;achat;1000,00;20,00;Acquisition BTC',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/crypto-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole('cell', { name: 'Acquisition' })).toBeVisible();
  await expect(
    page.getByRole('cell', { name: '1000.00' }).first(),
  ).toBeVisible();
  await expect(page.getByRole('cell', { name: '20.00' })).toBeVisible();
  await expect(page.getByText('prête', { exact: true }).first()).toBeVisible();

  await applyPendingTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/crypto-e2e\.csv/)).toContainText('appliqué');
  await expect(
    page.getByText('appliquée', { exact: true }).first(),
  ).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Acquisition' })).toBeVisible();
  await expect(page.getByText('1000.00').first()).toBeVisible();
});

test('crypto fiscal import reviews disposal fiscal inputs', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'crypto-tax-import-disposal-review-e2e@example.com',
    name: 'Crypto Tax Import Disposal Review E2E',
  });
  const cryptoAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Crypto import cession E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    institution: 'Ledger',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(cryptoAccount.id));
  await fillTaxImportFileName(page, 'crypto-cession-e2e.csv');
  await page
    .getByLabel(/CSV crypto/)
    .fill(
      [
        'date;type;amount;fees;global acquisition cost;portfolio value before disposal;notes',
        '2026-05-12;Cash-out;900,00;6,00;5800,00;7600,00;Cash-out partiel',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/crypto-cession-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(
    page.getByRole('columnheader', { name: 'Données fiscales' }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { exact: true, name: 'Cession' }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Prix total d'acquisition : 5800.00 · Valeur avant cession : 7600.00",
    ),
  ).toBeVisible();
});

test('crypto fiscal import warns when disposal global portfolio values are missing', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'crypto-tax-import-incomplete-disposal-e2e@example.com',
    name: 'Crypto Tax Import Incomplete Disposal E2E',
  });
  const cryptoAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Crypto import cession incomplète E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    institution: 'Ledger',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(cryptoAccount.id));
  await fillTaxImportFileName(page, 'crypto-cession-incomplete-e2e.csv');
  await page
    .getByLabel(/CSV crypto/)
    .fill(
      [
        'date;type;montant;frais;note',
        '2026-05-12;cession;900,00;6,00;Cash-out sans assiette globale',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(
    page.getByText(/crypto-cession-incomplete-e2e\.csv/),
  ).toBeVisible({
    timeout: 15_000,
  });
  await expect(
    page.getByRole('cell', { exact: true, name: 'Cession' }),
  ).toBeVisible();
  await expect(
    page.getByText(
      /Données crypto incomplètes : indiquez le prix total d’acquisition et la valeur du portefeuille avant cession/i,
    ),
  ).toBeVisible();
});

test('crypto fiscal import rejects incoherent disposal rows', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'crypto-tax-import-incoherent-disposal-e2e@example.com',
    name: 'Crypto Tax Import Incoherent Disposal E2E',
  });
  const cryptoAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Crypto import cession incohérente E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    institution: 'Ledger',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(cryptoAccount.id));
  await fillTaxImportFileName(page, 'crypto-cession-invalid-e2e.csv');
  await page
    .getByLabel(/CSV crypto/)
    .fill(
      [
        'date;type;montant;frais;prix total acquisition portefeuille;valeur portefeuille avant cession;note',
        '2026-05-12;cession;100,00;120,00;5800,00;7600,00;Frais incohérents',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/crypto-cession-invalid-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText('en erreur').first()).toBeVisible();
  await expect(
    page.getByText(/les frais ne peuvent pas dépasser le montant de cession/i),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Appliquer' }),
  ).not.toBeVisible();
});

test('crypto fiscal import rejects zero amounts and market data during review', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'crypto-tax-import-zero-values-e2e@example.com',
    name: 'Crypto Tax Import Zero Values E2E',
  });
  const cryptoAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Crypto import valeurs nulles E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    institution: 'Ledger',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(cryptoAccount.id));
  await fillTaxImportFileName(page, 'crypto-valeurs-nulles-e2e.csv');
  await page
    .getByLabel(/CSV crypto/)
    .fill(
      [
        'date;type;montant;frais;quantité;prix unitaire;note',
        '2026-05-12;achat;0,00;0,00;0,025;40000,00;Montant nul',
        '2026-05-13;achat;1000,00;0,00;0;40000,00;Quantité nulle',
        '2026-05-14;achat;1000,00;0,00;0,025;0;Prix nul',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/crypto-valeurs-nulles-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText('en erreur').first()).toBeVisible();
  await expect(
    page.getByText(/montant .*montant\/amount.*strictement positif/i),
  ).toBeVisible();
  await expect(
    page
      .getByText(
        /quantit.*quantity.*prix unitaire.*unit price.*strictement positifs/i,
      )
      .first(),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Appliquer' }),
  ).not.toBeVisible();
});

test('crypto fiscal import rejects duplicate rows after a first apply', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'crypto-tax-import-duplicate-e2e@example.com',
    name: 'Crypto Tax Import Duplicate E2E',
  });
  const cryptoAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Crypto import fiscal doublon E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    institution: 'Ledger',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });
  const csvText = [
    'date;type;montant;frais;note',
    '2026-05-12;achat;1000,00;20,00;Acquisition BTC',
  ].join('\n');

  await page.goto(getAccountRoute(cryptoAccount.id));
  await fillTaxImportFileName(page, 'crypto-first-e2e.csv');
  await page.getByLabel(/CSV crypto/).fill(csvText);
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);
  await applyPendingTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await fillTaxImportFileName(page, 'crypto-duplicate-e2e.csv');
  await page.getByLabel(/CSV crypto/).fill(csvText);
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/crypto-duplicate-e2e\.csv/)).toContainText(
    'à appliquer',
  );
  await expect(page.getByText(/Donnée fiscale déjà présente/i)).toBeVisible();
  await expect(page.getByText('en erreur').first()).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Appliquer' }),
  ).not.toBeVisible();
});

test('CTO fiscal import can be staged, reviewed and applied from an account', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brokerage-tax-import-e2e@example.com',
    name: 'Brokerage Tax Import E2E',
  });
  const brokerageAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO import fiscal E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Interactive Brokers',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });
  const brokeragePosition = await seedPortfolioPosition({
    accountId: brokerageAccount.id,
    label: 'ETF World',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
  });

  await seedPortfolioValuationSnapshot({
    positionId: brokeragePosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '1200.00',
  });

  await page.goto(`${getAccountRoute(brokerageAccount.id)}?tab=fiscal`);

  await expect(
    page.getByRole('heading', {
      name: 'Importer un historique fiscal CTO',
    }),
  ).toBeVisible();
  await fillTaxImportFileName(page, 'cto-e2e.csv');
  await page
    .getByLabel(/CSV CTO/)
    .fill(
      [
        'date;type;position;montant;prix de revient;frais;quantité;prix unitaire;note',
        '2026-05-12;achat;ETF World;1000,00;980,00;12,50;10;100,00;ETF World',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/cto-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole('cell', { name: 'Acquisition' })).toBeVisible();
  await expect(page.getByText('1000.00')).toBeVisible();
  await expect(page.getByText('12.50')).toBeVisible();
  await expect(page.getByText(/Quantit. : 10/)).toBeVisible();
  await expect(page.getByText(/Prix unitaire : 100.00/)).toBeVisible();
  await expect(page.getByText('prête', { exact: true }).first()).toBeVisible();

  await applyPendingTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/cto-e2e\.csv/)).toContainText('appliqué');
  await expect(page.getByText('appliquée', { exact: true })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Acquisition' })).toBeVisible();
  await expect(page.getByText('1000.00')).toBeVisible();
});

test('CTO fiscal import disposals reduce remaining cost basis', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brokerage-tax-import-disposal-e2e@example.com',
    name: 'Brokerage Tax Import Disposal E2E',
  });
  const brokerageAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO import cession E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Interactive Brokers',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });
  const brokeragePosition = await seedPortfolioPosition({
    accountId: brokerageAccount.id,
    label: 'ETF World',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
  });

  await seedPortfolioValuationSnapshot({
    positionId: brokeragePosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '900.00',
  });

  await page.goto(getAccountRoute(brokerageAccount.id));
  await fillTaxImportFileName(page, 'cto-cession-e2e.csv');
  await page
    .getByLabel(/CSV CTO/)
    .fill(
      [
        'date;type;position;montant;prix de revient;frais;note',
        '2024-01-01;achat;ETF World;1000,00;1000,00;20,00;Achat initial',
        '2025-01-01;vente;ETF World;480,00;400,00;10,00;Vente partielle',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/cto-cession-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole('cell', { name: 'Acquisition' })).toBeVisible();
  await expect(
    page.getByRole('cell', { exact: true, name: 'Cession' }),
  ).toBeVisible();
  await expect(page.getByText('400.00')).toBeVisible();

  await applyPendingTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/cto-cession-e2e\.csv/)).toContainText(
    'appliqué',
  );
  await expect(
    page.getByRole('cell', { exact: true, name: 'Cession' }),
  ).toBeVisible();
  await expect(page.getByText('400.00')).toBeVisible();
});

test('CTO fiscal import flags unknown position labels during review', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brokerage-tax-import-position-e2e@example.com',
    name: 'Brokerage Tax Import Position E2E',
  });
  const brokerageAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO import position inconnue E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Interactive Brokers',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(brokerageAccount.id));
  await fillTaxImportFileName(page, 'cto-position-e2e.csv');
  await page
    .getByLabel(/CSV CTO/)
    .fill(
      [
        'date;type;position;montant;prix de revient;frais;note',
        '2026-05-12;achat;ETF Inconnu;1000,00;980,00;12,50;ETF',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/cto-position-e2e\.csv/)).toBeVisible();
  await expect(page.getByText('ETF Inconnu')).toBeVisible();
  await expect(page.getByText('en erreur').first()).toBeVisible();
  await expect(page.getByText(/Support introuvable/i)).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Appliquer' }),
  ).not.toBeVisible();
});

test('CTO fiscal import rejects disposals without cost basis during review', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brokerage-tax-import-missing-cost-basis-e2e@example.com',
    name: 'Brokerage Tax Import Missing Cost Basis E2E',
  });
  const brokerageAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO import cession sans PRU E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Interactive Brokers',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(brokerageAccount.id));
  await fillTaxImportFileName(page, 'cto-cession-sans-pru-e2e.csv');
  await page
    .getByLabel(/CSV CTO/)
    .fill(
      [
        'date;type;montant;frais;note',
        '2026-05-12;vente;1000,00;12,50;Vente sans PRU',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/cto-cession-sans-pru-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(
    page.getByRole('cell', { exact: true, name: 'Cession' }),
  ).toBeVisible();
  await expect(page.getByText('en erreur').first()).toBeVisible();
  await expect(
    page.getByText(/renseignez le prix de revient c.d. pour appliquer/i),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Appliquer' }),
  ).not.toBeVisible();
});

test('CTO fiscal import rejects zero amounts and market data during review', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brokerage-tax-import-zero-values-e2e@example.com',
    name: 'Brokerage Tax Import Zero Values E2E',
  });
  const brokerageAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO import valeurs nulles E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Interactive Brokers',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(brokerageAccount.id));
  await fillTaxImportFileName(page, 'cto-valeurs-nulles-e2e.csv');
  await page
    .getByLabel(/CSV CTO/)
    .fill(
      [
        'date;type;montant;prix de revient;frais;quantité;prix unitaire;note',
        '2026-05-12;achat;0,00;0,00;0,00;10;100,00;Montant nul',
        '2026-05-13;achat;1000,00;980,00;0,00;0;100,00;Quantité nulle',
        '2026-05-14;achat;1000,00;980,00;0,00;10;0;Prix nul',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/cto-valeurs-nulles-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText('en erreur').first()).toBeVisible();
  await expect(
    page.getByText(/montant .*montant\/amount.*strictement positif/i),
  ).toBeVisible();
  await expect(
    page
      .getByText(
        /quantit.*quantity.*prix unitaire.*unit price.*strictement positifs/i,
      )
      .first(),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Appliquer' }),
  ).not.toBeVisible();
});

test('CTO fiscal import rejects zero cost basis during review', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brokerage-tax-import-zero-cost-basis-e2e@example.com',
    name: 'Brokerage Tax Import Zero Cost Basis E2E',
  });
  const brokerageAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO import PRU nul E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Interactive Brokers',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(brokerageAccount.id));
  await fillTaxImportFileName(page, 'cto-pru-nul-e2e.csv');
  await page
    .getByLabel(/CSV CTO/)
    .fill(
      [
        'date;type;montant;prix de revient;frais;note',
        '2026-05-12;vente;1000,00;0,00;12,50;PRU cédé nul',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/cto-pru-nul-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText('en erreur').first()).toBeVisible();
  await expect(
    page.getByText(/prix de revient .*cost basis.*strictement positif/i),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Appliquer' }),
  ).not.toBeVisible();
});

test('assurance-vie fiscal import can be staged, reviewed and applied from an account', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'life-insurance-tax-import-e2e@example.com',
    name: 'Life Insurance Tax Import E2E',
  });
  const lifeInsuranceAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Assurance-vie import fiscal E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    institution: 'Linxea',
    openedAt: new Date('2017-01-01T00:00:00.000Z'),
  });

  await page.goto(`${getAccountRoute(lifeInsuranceAccount.id)}?tab=fiscal`);

  await expect(
    page.getByRole('heading', {
      name: 'Importer un historique fiscal assurance-vie',
    }),
  ).toBeVisible();
  await fillTaxImportFileName(page, 'assurance-vie-e2e.csv');
  await page
    .getByLabel(/CSV assurance-vie/)
    .fill(
      [
        'date;type;montant;support;note',
        '2026-05-12;produit taxable;800,00;;Gain UC',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/assurance-vie-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(
    page.getByRole('cell', { name: 'Produit taxable' }),
  ).toBeVisible();
  await expect(page.getByText('800.00')).toBeVisible();
  await expect(page.getByText('prête', { exact: true })).toBeVisible();

  await applyPendingTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/assurance-vie-e2e\.csv/)).toContainText(
    'appliqué',
  );
  await expect(page.getByText('appliquée', { exact: true })).toBeVisible();
  await expect(page.getByText('Produit taxable').last()).toBeVisible();
});

test('assurance-vie fiscal import preserves historical product regimes for estimates', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'life-insurance-historical-import-e2e@example.com',
    name: 'Life Insurance Historical Import E2E',
  });
  const lifeInsuranceAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Assurance-vie import historique E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    institution: 'Linxea',
    openedAt: new Date('2014-01-01T00:00:00.000Z'),
  });
  const lifeInsurancePosition = await seedPortfolioPosition({
    accountId: lifeInsuranceAccount.id,
    label: 'Fonds euros import historique',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
  });

  await updateProfileTaxHouseholdStatus({
    profileId: user.profileId,
    taxHouseholdStatus: 'SINGLE',
  });
  await seedPortfolioTransaction({
    accountId: lifeInsuranceAccount.id,
    amount: '7000.00',
    executedAt: new Date('2016-01-02T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    portfolioPositionId: lifeInsurancePosition.id,
  });
  await seedPortfolioValuationSnapshot({
    positionId: lifeInsurancePosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '11000.00',
  });

  await page.goto(getAccountRoute(lifeInsuranceAccount.id));
  await fillTaxImportFileName(page, 'assurance-vie-historique.csv');
  await page
    .getByLabel(/CSV assurance-vie/)
    .fill(
      [
        'date;type;montant;support;note',
        '2016-01-02;prime avant 2017;7000,00;Fonds euros import historique;Versement ancien',
        '2026-02-01;produit avant 2017;3100,00;Fonds euros import historique;Gain ancien',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/assurance-vie-historique\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole('cell', { name: 'Prime' })).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'Produit taxable' }),
  ).toBeVisible();
  await expect(
    page.getByText(/Régime : assurance-vie avant 27\/09\/2017/i),
  ).toHaveCount(2);

  await applyPendingTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/assurance-vie-historique\.csv/)).toContainText(
    'appliqué',
  );
  await expect(page.getByText(/3.?256,00/).first()).toBeVisible();
  await openFirstAccountFiscalDetails(page);
  await expect(
    page.getByText(/L’estimation utilise l’historique fiscal disponible/i),
  ).toBeVisible();
  await expect(
    page.getByText('2 éléments d’historique fiscal utilisés.').first(),
  ).toBeVisible();
  await expect(page.getByText('1 produits taxables').first()).toBeVisible();
  await expect(page.getByText('3100.00').first()).toBeVisible();
});

test('assurance-vie fiscal import rejects zero amounts during review', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'life-insurance-tax-import-zero-values-e2e@example.com',
    name: 'Life Insurance Tax Import Zero Values E2E',
  });
  const lifeInsuranceAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Assurance-vie import valeurs nulles E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    institution: 'Linxea',
    openedAt: new Date('2017-01-01T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(lifeInsuranceAccount.id));
  await fillTaxImportFileName(page, 'assurance-vie-valeurs-nulles-e2e.csv');
  await page
    .getByLabel(/CSV assurance-vie/)
    .fill(
      [
        'date;type;montant;support;note',
        '2026-05-12;produit taxable;0,00;unités de compte;Montant nul',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(
    page.getByText(/assurance-vie-valeurs-nulles-e2e\.csv/),
  ).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText('en erreur').first()).toBeVisible();
  await expect(
    page.getByText(/montant .*montant\/amount.*strictement positif/i),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Appliquer' }),
  ).not.toBeVisible();
});

test('employee savings fiscal import can be staged, reviewed and applied from an account', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'employee-savings-tax-import-e2e@example.com',
    name: 'Employee Savings Tax Import E2E',
  });
  const peeAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEE import fiscal E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.pee,
    institution: 'Epsor',
    openedAt: new Date('2019-01-01T00:00:00.000Z'),
    taxExitMode: PORTFOLIO_TAX_EXIT_MODES.standardUnlocking,
  });
  const peePosition = await seedPortfolioPosition({
    accountId: peeAccount.id,
    label: 'FCPE import fiscal',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.fund,
  });

  await seedPortfolioValuationSnapshot({
    positionId: peePosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '1500.00',
  });

  await page.goto(`${getAccountRoute(peeAccount.id)}?tab=fiscal`);

  await expect(
    page.getByRole('heading', {
      name: 'Importer un historique fiscal épargne salariale',
    }),
  ).toBeVisible();
  await fillTaxImportFileName(page, 'pee-e2e.csv');
  await page
    .getByLabel(/CSV épargne salariale/)
    .fill(
      [
        'date;type;position;montant;date de disponibilité;note',
        '2026-01-10;participation;FCPE import fiscal;1200,00;2031-01-10;Participation bloquée',
        '2026-12-31;produit;FCPE import fiscal;180,00;;Gain latent',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/pee-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(
    page.getByRole('cell', { name: 'Versement', exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'Produit', exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'FCPE import fiscal' }).first(),
  ).toBeVisible();
  await expect(page.getByText(/Disponible le : 2031-01-10/i)).toBeVisible();
  await expect(
    page.getByText(/Régime : épargne salariale bloquée/i),
  ).toBeVisible();
  await expect(page.getByText('prête', { exact: true }).first()).toBeVisible();

  await applyPendingTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/pee-e2e\.csv/)).toContainText('appliqué');
  await expect(
    page.getByText('appliquée', { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'Versement', exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'Produit', exact: true }).first(),
  ).toBeVisible();
});

test('employee savings fiscal import rejects payments without availability dates', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'employee-savings-tax-import-invalid-e2e@example.com',
    name: 'Employee Savings Tax Import Invalid E2E',
  });
  const peeAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEE import fiscal invalide E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.pee,
    institution: 'Epsor',
    openedAt: new Date('2019-01-01T00:00:00.000Z'),
    taxExitMode: PORTFOLIO_TAX_EXIT_MODES.standardUnlocking,
  });

  await page.goto(getAccountRoute(peeAccount.id));
  await fillTaxImportFileName(page, 'pee-invalid-e2e.csv');
  await page
    .getByLabel(/CSV épargne salariale/)
    .fill(
      [
        'date;type;montant;date de disponibilité;note',
        '2026-01-10;versement;1200,00;;Disponibilité absente',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/pee-invalid-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText('en erreur').first()).toBeVisible();
  await expect(
    page.getByText(/date de disponibilit.*available at.*requise/i),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Appliquer' }),
  ).not.toBeVisible();
});

test('employee savings fiscal import rejects zero amounts during review', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'employee-savings-tax-import-zero-values-e2e@example.com',
    name: 'Employee Savings Tax Import Zero Values E2E',
  });
  const peeAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEE import valeurs nulles E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.pee,
    institution: 'Epsor',
    openedAt: new Date('2019-01-01T00:00:00.000Z'),
    taxExitMode: PORTFOLIO_TAX_EXIT_MODES.standardUnlocking,
  });

  await page.goto(getAccountRoute(peeAccount.id));
  await fillTaxImportFileName(page, 'pee-valeurs-nulles-e2e.csv');
  await page
    .getByLabel(/CSV épargne salariale/)
    .fill(
      [
        'date;type;montant;date de disponibilité;note',
        '2026-01-10;versement;0,00;2031-01-10;Montant nul',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/pee-valeurs-nulles-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText('en erreur').first()).toBeVisible();
  await expect(
    page.getByText(/montant .*montant\/amount.*strictement positif/i),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Appliquer' }),
  ).not.toBeVisible();
});

test('crypto fiscal import with invalid rows can be reviewed and ignored', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'crypto-tax-import-invalid-e2e@example.com',
    name: 'Crypto Tax Import Invalid E2E',
  });
  const cryptoAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Crypto import fiscal invalide E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    institution: 'Ledger',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(cryptoAccount.id));
  await fillTaxImportFileName(page, 'crypto-invalid-e2e.csv');
  await page
    .getByLabel(/CSV crypto/)
    .fill(
      ['date;type;montant;frais', 'bad-date;cession;5000,00;12,50'].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/crypto-invalid-e2e\.csv/)).toBeVisible();
  await expect(page.getByText('en erreur').first()).toBeVisible();
  await expect(
    page.getByText(/Corrigez ou retirez les lignes en erreur/i),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Appliquer' }),
  ).not.toBeVisible();

  await page.getByRole('button', { exact: true, name: 'Ignorer' }).click();
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/crypto-invalid-e2e\.csv/)).toContainText(
    'ignoré',
  );
  await expect(page.getByText('ignorée', { exact: true })).toBeVisible();
});

test('crypto fiscal import can ignore one invalid row and apply remaining ready rows', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'crypto-tax-import-mixed-e2e@example.com',
    name: 'Crypto Tax Import Mixed E2E',
  });
  const cryptoAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Crypto import fiscal mixte E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    institution: 'Ledger',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(cryptoAccount.id));
  await fillTaxImportFileName(page, 'crypto-mixed-e2e.csv');
  await page
    .getByLabel(/CSV crypto/)
    .fill(
      [
        'date;type;montant;frais',
        '2026-05-12;achat;1000,00;12,50',
        'bad-date;cession;5000,00;12,50',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/crypto-mixed-e2e\.csv/)).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Acquisition' })).toBeVisible();
  await expect(page.getByText('en erreur').first()).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Appliquer' }),
  ).not.toBeVisible();

  await page
    .getByRole('row')
    .filter({ has: page.getByText('en erreur') })
    .getByRole('button', { name: 'Ignorer la ligne' })
    .click();
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText('ignorée', { exact: true })).toBeVisible();
  await applyPendingTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/crypto-mixed-e2e\.csv/)).toContainText(
    'appliqué',
  );
  await expect(page.getByText('appliquée', { exact: true })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Acquisition' })).toBeVisible();
});
