import { Info } from 'lucide-react';

import { LANDING_PREVIEW } from './landing-preview-data';

const euros = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});
const chart = { width: 400, height: 152, min: 114000, max: 130000 };
const ticks = [130000, 122000, 114000];
const points = LANDING_PREVIEW.points
  .map((point, index) => {
    const x = (index / (LANDING_PREVIEW.points.length - 1)) * chart.width;
    const y =
      ((chart.max - point.value) / (chart.max - chart.min)) * chart.height;
    return `${x},${y}`;
  })
  .join(' ');

/** Renders a responsive server-only example with a textual chart equivalent. */
export function LandingProductPreview(): React.JSX.Element {
  return (
    <div className="min-w-0 rounded-2xl border border-border bg-card p-4 text-card-foreground sm:p-5 xl:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <p className="inline-flex items-center gap-2 text-muted-foreground">
          <Info aria-hidden="true" className="size-4" /> Exemple fictif
        </p>
        <p className="text-muted-foreground">{LANDING_PREVIEW.period}</p>
      </div>
      <dl className="mt-5 flex flex-wrap justify-between gap-x-6 gap-y-4 border-y border-border py-4 xl:rounded-xl xl:border xl:px-5">
        <div>
          <dt className="text-sm text-muted-foreground">Patrimoine total</dt>
          <dd className="mt-1 font-mono text-3xl font-semibold tabular-nums sm:text-4xl">
            {euros.format(LANDING_PREVIEW.ending)}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">
            Variation sur la période
          </dt>
          <dd className="mt-2 font-mono text-xl font-semibold tabular-nums text-accent">
            +{euros.format(LANDING_PREVIEW.ending - LANDING_PREVIEW.opening)}
          </dd>
        </div>
      </dl>
      <div className="mt-5 grid min-w-0 gap-6 sm:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:grid-cols-1 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <figure
          className="min-w-0 xl:rounded-xl xl:border xl:border-border xl:p-4"
          aria-labelledby="landing-evolution-title"
        >
          <figcaption
            id="landing-evolution-title"
            className="text-sm font-semibold"
          >
            Évolution du patrimoine
          </figcaption>
          <div
            className="mt-5 grid grid-cols-[3rem_minmax(0,1fr)] gap-2"
            aria-hidden="true"
          >
            <div className="flex h-40 flex-col justify-between font-mono text-xs tabular-nums text-muted-foreground">
              {ticks.map((tick) => (
                <span key={tick}>{tick / 1000} k€</span>
              ))}
            </div>
            <div className="min-w-0">
              <svg
                viewBox={`0 0 ${chart.width} ${chart.height}`}
                preserveAspectRatio="none"
                className="h-40 w-full overflow-visible"
              >
                {ticks.map((tick) => (
                  <line
                    key={tick}
                    x1="0"
                    x2={chart.width}
                    y1={
                      ((chart.max - tick) / (chart.max - chart.min)) *
                      chart.height
                    }
                    y2={
                      ((chart.max - tick) / (chart.max - chart.min)) *
                      chart.height
                    }
                    className="stroke-border"
                    strokeDasharray="4 4"
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
                <polyline
                  points={points}
                  fill="none"
                  className="stroke-accent"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              <div className="mt-3 flex justify-between gap-2 font-mono text-xs text-muted-foreground">
                {LANDING_PREVIEW.points.map((point, index) => (
                  <span
                    key={point.date}
                    className={
                      index === 0 || index === LANDING_PREVIEW.points.length - 1
                        ? ''
                        : 'hidden sm:inline lg:hidden 2xl:inline'
                    }
                  >
                    {point.label}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <table className="sr-only">
            <caption>Valeurs de l’exemple fictif</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Patrimoine</th>
              </tr>
            </thead>
            <tbody>
              {LANDING_PREVIEW.points.map((point) => (
                <tr key={point.date}>
                  <th scope="row">{point.date}</th>
                  <td>{euros.format(point.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </figure>
        <section
          aria-labelledby="landing-allocation-title"
          className="min-w-0 border-t border-border pt-5 sm:border-t-0 sm:pt-0 lg:border-t lg:pt-5 xl:rounded-xl xl:border xl:border-border xl:p-4"
        >
          <h2 id="landing-allocation-title" className="text-sm font-semibold">
            Répartition
          </h2>
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="mx-auto mt-4 hidden size-28 sm:block lg:hidden xl:block"
          >
            {LANDING_PREVIEW.allocation.map((account, index) => {
              const preceding = LANDING_PREVIEW.allocation
                .slice(0, index)
                .reduce((sum, item) => sum + item.value, 0);
              const share = (account.value / LANDING_PREVIEW.ending) * 100;
              return (
                <circle
                  key={account.label}
                  cx="50"
                  cy="50"
                  r="38"
                  fill="none"
                  stroke={account.color}
                  strokeWidth="18"
                  pathLength="100"
                  strokeDasharray={`${share} ${100 - share}`}
                  strokeDashoffset={(-preceding / LANDING_PREVIEW.ending) * 100}
                  transform="rotate(-90 50 50)"
                />
              );
            })}
          </svg>
          <ul
            aria-label="Répartition par compte"
            className="mt-4 space-y-3 text-xs"
          >
            {LANDING_PREVIEW.allocation.map((account) => (
              <li
                key={account.label}
                className="flex flex-wrap items-center justify-between gap-2"
              >
                <span className="inline-flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: account.color }}
                  />
                  {account.label}
                </span>
                <span className="font-mono tabular-nums">
                  {euros.format(account.value)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <p className="mt-5 border-t border-border pt-4 text-xs leading-5 text-muted-foreground">
        <span>{euros.format(LANDING_PREVIEW.opening)} au 15 mai 2024</span>,
        puis{' '}
        <span>
          {euros.format(LANDING_PREVIEW.externalAdditions)} d’apports nets
          externes
        </span>{' '}
        et <span>{euros.format(LANDING_PREVIEW.gain)} de gains</span> :{' '}
        <span>{euros.format(LANDING_PREVIEW.ending)} au 15 mai 2025</span>.
      </p>
    </div>
  );
}
