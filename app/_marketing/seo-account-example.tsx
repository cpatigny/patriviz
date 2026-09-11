/** @fileoverview Static account examples built exclusively from illustrative values. */
import { ArrowDownLeft, ArrowUpRight, Coins } from 'lucide-react';

import { Card } from '@/components/ui/card';

/** Reading emphasis for each public account example. */
export type AccountExampleView =
  | 'positions'
  | 'supports'
  | 'operations'
  | 'accounts';

const POSITIONS = [
  { value: 18_000, gain: 3_000 },
  { value: 8_400, gain: 900 },
  { value: 6_000, gain: 500 },
] as const;

const TOTAL_VALUE = POSITIONS.reduce(
  (sum, position) => sum + position.value,
  0,
);
const TOTAL_GAIN = POSITIONS.reduce((sum, position) => sum + position.gain, 0);
const NUMBER_FORMAT = new Intl.NumberFormat('fr-FR');
const PERCENT_FORMAT = new Intl.NumberFormat('fr-FR', {
  style: 'percent',
  maximumFractionDigits: 1,
});
const ACCOUNT_ALLOCATION = [
  {
    name: 'PEA',
    value: POSITIONS[0].value + POSITIONS[2].value,
    fill: 'bg-accent',
  },
  { name: 'CTO', value: POSITIONS[1].value, fill: 'bg-foreground/50' },
] as const;

function euros(value: number) {
  return `${NUMBER_FORMAT.format(value).replaceAll('\u202f', ' ')} €`;
}

function StockAccountAllocation() {
  return (
    <section
      aria-labelledby="account-allocation-title"
      className="border-t border-border bg-muted/40 px-5 py-5 sm:px-6"
    >
      <h3 id="account-allocation-title" className="font-semibold">
        Répartition entre comptes
      </h3>
      <div
        className="mt-4 flex h-3 gap-1 overflow-hidden rounded-sm"
        aria-hidden="true"
      >
        {ACCOUNT_ALLOCATION.map((account) => (
          <span
            key={account.name}
            className={account.fill}
            style={{ width: `${(account.value / TOTAL_VALUE) * 100}%` }}
          />
        ))}
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-5">
        {ACCOUNT_ALLOCATION.map((account) => (
          <div key={account.name}>
            <dt className="flex items-center gap-2 text-sm font-medium">
              <span
                className={`size-2.5 rounded-sm ${account.fill}`}
                aria-hidden="true"
              />
              {account.name}
            </dt>
            <dd className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1 font-mono tabular-nums">
              <span className="font-semibold">{euros(account.value)}</span>
              <span className="text-sm text-muted-foreground">
                {PERCENT_FORMAT.format(account.value / TOTAL_VALUE)}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function CtoOperations() {
  return (
    <section
      aria-labelledby="account-operations-title"
      className="border-t border-border bg-muted/40 px-5 py-5 sm:px-6"
    >
      <h3 id="account-operations-title" className="font-semibold">
        Lire les opérations du CTO
      </h3>
      <ul className="mt-4 grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Achats', detail: 'Coût des titres', Icon: ArrowDownLeft },
          { label: 'Ventes', detail: 'Résultat réalisé', Icon: ArrowUpRight },
          { label: 'Dividendes', detail: 'Revenus du compte', Icon: Coins },
        ].map(({ label, detail, Icon }) => (
          <li key={label} className="flex items-start gap-3">
            <Icon
              className="mt-0.5 size-4 shrink-0 text-accent"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-semibold">{label}</p>
              <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm leading-6 text-muted-foreground">
        Le résultat réalisé dépend des données disponibles.
      </p>
    </section>
  );
}

/**
 * Relates the incumbent fictional positions to their account-specific reading.
 * @param props Account labels and the presentation relevant to the current page.
 * @returns A semantic, server-rendered illustration with internally derived totals.
 */
export function SeoAccountExample({
  name,
  title,
  supports,
  view,
}: {
  name: string;
  title: string;
  supports: readonly [string, string, string];
  view: AccountExampleView;
}) {
  const insurance = view === 'supports';

  return (
    <Card className="min-w-0 self-start overflow-hidden rounded-2xl">
      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <h2 className="text-xl font-semibold">{title}</h2>
          <p className="text-sm text-muted-foreground">
            Exemple fictif · {name}
          </p>
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
          <div>
            <dt className="text-sm text-muted-foreground">
              {insurance ? 'Valeur des supports' : 'Valeur des titres'}
            </dt>
            <dd className="mt-2 whitespace-nowrap font-mono text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
              {euros(TOTAL_VALUE)}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">
              {insurance ? 'Coût des supports' : 'Coût des titres'}
            </dt>
            <dd className="mt-2 whitespace-nowrap font-mono text-xl font-semibold tabular-nums sm:pt-1">
              {euros(TOTAL_VALUE - TOTAL_GAIN)}
            </dd>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <dt className="text-sm text-muted-foreground">
              Plus-value latente
            </dt>
            <dd className="mt-2 whitespace-nowrap font-mono text-xl font-semibold tabular-nums text-accent sm:pt-1">
              +{euros(TOTAL_GAIN)}
            </dd>
          </div>
        </dl>
      </div>
      {view === 'accounts' ? <StockAccountAllocation /> : null}
      <table className="w-full table-fixed border-collapse text-sm sm:text-base">
        <caption
          className={
            insurance
              ? 'border-t border-border px-5 py-3 text-left text-sm text-muted-foreground sm:px-6'
              : 'sr-only'
          }
        >
          {insurance
            ? 'Répartition des supports · part de la valeur du contrat'
            : `Exemple fictif de positions ${name}`}
        </caption>
        <thead className="border-y border-border bg-muted/40 text-left text-xs text-muted-foreground sm:text-sm">
          <tr>
            <th scope="col" className="w-[38%] px-4 py-4 font-medium sm:px-6">
              Support
            </th>
            <th scope="col" className="px-2 py-4 text-right font-medium">
              Valeur
            </th>
            <th
              scope="col"
              className="px-4 py-4 text-right font-medium sm:px-6"
            >
              Plus-value latente
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {POSITIONS.map((position, index) => (
            <tr key={supports[index]}>
              <th
                scope="row"
                className="px-4 py-5 text-left font-medium sm:px-6"
              >
                {supports[index]}
                {insurance ? (
                  <span className="mt-3 block">
                    <span
                      className="block h-1.5 overflow-hidden rounded-sm bg-accent/10"
                      aria-hidden="true"
                    >
                      <span
                        className="block h-full bg-accent"
                        style={{
                          width: `${(position.value / TOTAL_VALUE) * 100}%`,
                        }}
                      />
                    </span>
                    <span className="mt-1.5 block font-mono text-xs font-normal tabular-nums text-muted-foreground">
                      {PERCENT_FORMAT.format(position.value / TOTAL_VALUE)}
                    </span>
                  </span>
                ) : null}
              </th>
              <td className="whitespace-nowrap px-2 py-5 text-right font-mono tabular-nums">
                {euros(position.value)}
              </td>
              <td className="whitespace-nowrap px-4 py-5 text-right font-mono tabular-nums text-accent sm:px-6">
                +{euros(position.gain)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {view === 'operations' ? <CtoOperations /> : null}
    </Card>
  );
}
