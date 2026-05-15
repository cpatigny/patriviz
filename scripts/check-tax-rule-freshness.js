/**
 * @fileoverview CLI check for portfolio tax-rule source freshness and
 * effective-date governance.
 */

/**
 * Runs the tax-rule freshness check and exits non-zero when maintainers need to
 * review sources or create replacement rule versions.
 */
async function main() {
  const {
    getPortfolioTaxRuleFreshnessDiagnostics,
    PORTFOLIO_TAX_RULE_EXPIRY_WARNING_DAYS,
    PORTFOLIO_TAX_RULE_SOURCE_MAX_AGE_DAYS,
  } = await import('../lib/portfolio/tax/rules/portfolio-tax-rules.ts');
  const checkedAt = parseCheckedAt(process.argv.slice(2));

  if (!checkedAt) {
    process.exitCode = 1;
    return;
  }

  const diagnostics = getPortfolioTaxRuleFreshnessDiagnostics({ checkedAt });

  if (diagnostics.length === 0) {
    console.log(
      `Tax-rule freshness OK for ${formatDateKey(checkedAt)}. ` +
        `Source max age: ${PORTFOLIO_TAX_RULE_SOURCE_MAX_AGE_DAYS} days. ` +
        `Expiry warning: ${PORTFOLIO_TAX_RULE_EXPIRY_WARNING_DAYS} days.`,
    );
    return;
  }

  console.error(
    `Tax-rule freshness check failed for ${formatDateKey(checkedAt)}:`,
  );

  for (const diagnostic of diagnostics) {
    console.error(`- ${formatDiagnostic(diagnostic)}`);
  }

  process.exitCode = 1;
}

function parseCheckedAt(args) {
  const checkedAtArgument = args.find((argument) =>
    argument.startsWith('--checked-at='),
  );

  if (!checkedAtArgument) {
    return new Date();
  }

  const value = checkedAtArgument.slice('--checked-at='.length);
  const parsed = new Date(`${value}T00:00:00.000Z`);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(parsed.getTime())) {
    console.error('Invalid --checked-at value. Expected YYYY-MM-DD.');
    return null;
  }

  return parsed;
}

function formatDiagnostic(diagnostic) {
  if (diagnostic.kind === 'source_stale') {
    return `Source stale: ${diagnostic.sourceLabel} (${diagnostic.ageInDays} days) ${diagnostic.sourceUrl}`;
  }

  if (diagnostic.kind === 'source_accessed_in_future') {
    return `Source accessed in the future: ${diagnostic.sourceLabel} (${diagnostic.ageInDays} days) ${diagnostic.sourceUrl}`;
  }

  if (diagnostic.kind === 'rule_expired') {
    return `Rule expired: ${diagnostic.ruleLabel} (${diagnostic.ruleId}) expired on ${diagnostic.effectiveTo}`;
  }

  return `Rule expiring: ${diagnostic.ruleLabel} (${diagnostic.ruleId}) expires on ${diagnostic.effectiveTo} in ${diagnostic.daysUntilExpiration} days`;
}

function formatDateKey(value) {
  return value.toISOString().slice(0, 10);
}

void main();
