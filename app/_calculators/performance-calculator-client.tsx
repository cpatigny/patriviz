'use client';

/**
 * @fileoverview Interactive public performance calculator forms.
 */

import {
  Clipboard,
  Copy,
  Download,
  FileText,
  Plus,
  RotateCcw,
  Save,
  Share2,
  Trash2,
} from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  calculatePublicModifiedDietz,
  calculatePublicTwr,
  calculatePublicXirrFromPeriodForm,
  calculatePublicXirrFromSpecializedForm,
  calculateValueAfterExternalFlow,
  parsePublicAmount,
  parsePublicDate,
  type PublicPeriodFlow,
  type PublicPeriodFlowKind,
  type PublicXirrFlow,
  type PublicXirrFlowKind,
} from '@/lib/portfolio/public-performance-calculators';
import type { PeriodPerformanceFlowKind } from '@/lib/portfolio/portfolio-period-performance';

type CalculatorMode = 'global' | 'modified-dietz' | 'tri' | 'twr';

type PerformanceCalculatorClientProps = {
  mode: CalculatorMode;
};

type PeriodFlowRow = {
  amount: string;
  date: string;
  id: string;
  kind: PublicPeriodFlowKind;
};

type XirrFlowRow = {
  amount: string;
  date: string;
  id: string;
  kind: PublicXirrFlowKind;
};

type TwrStepRow = {
  endValue: string;
  endDate: string;
  flowAmount: string;
  flowDate: string;
  flowKind: PeriodPerformanceFlowKind;
  id: string;
  overrideAfterFlow: boolean;
  overrideStartValue: boolean;
  startValue: string;
  valueAfterFlow: string;
  valueBeforeFlow: string;
};

type CalculatorScenario = {
  endDate?: string | undefined;
  endValue?: string | undefined;
  flows?: PeriodFlowRow[] | undefined;
  initialDate?: string | undefined;
  initialValue?: string | undefined;
  mode: CalculatorMode;
  startDate?: string | undefined;
  startValue?: string | undefined;
  steps?: TwrStepRow[] | undefined;
  xirrFlows?: XirrFlowRow[] | undefined;
};

const PERCENT_FORMATTER = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
  style: 'percent',
});

const MONEY_FORMATTER = new Intl.NumberFormat('fr-FR', {
  currency: 'EUR',
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
  style: 'currency',
});

const DATE_FORMATTER = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: 'long',
  year: 'numeric',
});

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const SCENARIO_PARAM = 'scenario';
const MAX_PREFILLED_SCENARIO_LENGTH = 6000;
const LOCAL_SCENARIO_STORAGE_KEY = 'patriviz.publicCalculatorScenarios.v1';
const MAX_LOCAL_SCENARIOS = 5;

const GLOBAL_EXAMPLE = {
  endDate: '2026-12-15',
  endValue: '12350',
  flows: [
    { amount: '1000', date: '2026-04-01', id: 'flow-1', kind: 'deposit' },
    { amount: '500', date: '2026-09-01', id: 'flow-2', kind: 'withdrawal' },
  ] satisfies PeriodFlowRow[],
  startDate: '2026-01-15',
  startValue: '10000',
};

const DIETZ_EXAMPLE = {
  endDate: '2026-12-31',
  endValue: '11200',
  flows: [
    { amount: '2000', date: '2026-02-01', id: 'flow-1', kind: 'deposit' },
  ] satisfies PeriodFlowRow[],
  startDate: '2026-01-01',
  startValue: '9000',
};

const TRI_EXAMPLE = [
  { amount: '4000', date: '2026-01-01', id: 'xirr-1', kind: 'investment' },
  { amount: '1500', date: '2026-10-01', id: 'xirr-2', kind: 'investment' },
  { amount: '6100', date: '2027-01-01', id: 'xirr-3', kind: 'final_value' },
] satisfies XirrFlowRow[];

const TWR_EXAMPLE = {
  initialDate: '2026-01-01',
  initialValue: '1000',
  steps: [
    {
      endValue: '1800',
      endDate: '2026-06-30',
      flowAmount: '500',
      flowDate: '2026-03-31',
      flowKind: 'contribution',
      id: 'twr-1',
      overrideAfterFlow: false,
      overrideStartValue: false,
      startValue: '1000',
      valueAfterFlow: '',
      valueBeforeFlow: '1100',
    },
    {
      endValue: '1912.50',
      endDate: '2026-12-31',
      flowAmount: '300',
      flowDate: '2026-09-30',
      flowKind: 'withdrawal',
      id: 'twr-2',
      overrideAfterFlow: false,
      overrideStartValue: false,
      startValue: '1800',
      valueAfterFlow: '',
      valueBeforeFlow: '1720',
    },
  ] satisfies TwrStepRow[],
};

/**
 * Renders the requested public calculator mode.
 *
 * @param props Calculator mode selected by the route.
 * @returns Interactive calculator form and results.
 */
export function PerformanceCalculatorClient({
  mode,
}: PerformanceCalculatorClientProps) {
  if (mode === 'tri') {
    return <XirrCashFlowForm />;
  }

  if (mode === 'twr') {
    return <TwrSubperiodForm initiallyOpen />;
  }

  return (
    <PeriodPerformanceForm
      focus={mode === 'modified-dietz' ? 'modified-dietz' : 'global'}
    />
  );
}

function PeriodPerformanceForm({
  focus,
}: {
  focus: 'global' | 'modified-dietz';
}) {
  const example = getPeriodExample(focus);
  const [initialState] = useState(() => getInitialPeriodState(focus, example));
  const [startDate, setStartDate] = useState(initialState.startDate);
  const [endDate, setEndDate] = useState(initialState.endDate);
  const [startValue, setStartValue] = useState(initialState.startValue);
  const [endValue, setEndValue] = useState(initialState.endValue);
  const [flows, setFlows] = useState<PeriodFlowRow[]>(initialState.flows);
  const [loadedFromLink, setLoadedFromLink] = useState(
    initialState.loadedFromLink,
  );
  const [showTwr, setShowTwr] = useState(false);
  const parsedInput = useMemo(
    () => parsePeriodInput({ endDate, endValue, flows, startDate, startValue }),
    [endDate, endValue, flows, startDate, startValue],
  );

  function resetForm() {
    setStartDate(example.startDate);
    setEndDate(example.endDate);
    setStartValue(example.startValue);
    setEndValue(example.endValue);
    setFlows(example.flows);
    setLoadedFromLink(false);
    setShowTwr(false);
  }

  return (
    <div className="grid gap-6">
      {loadedFromLink ? <SharedScenarioNotice onReset={resetForm} /> : null}
      <CalculatorFormShell
        description="Saisissez les valeurs de début et de fin, puis les apports et retraits datés. Les montants restent dans votre navigateur."
        title="Données de la période"
      >
        <div className="grid gap-4 md:grid-cols-2">
          <TextField
            label="Date de début"
            type="date"
            value={startDate}
            onChange={setStartDate}
          />
          <TextField
            label="Valeur initiale"
            description="Valeur totale du portefeuille à cette date. Les versements et retraits renseignés ci-dessous sont pris en compte séparément."
            value={startValue}
            onChange={setStartValue}
          />
          <TextField
            label="Date de fin"
            type="date"
            value={endDate}
            onChange={setEndDate}
          />
          <TextField
            label="Valeur finale"
            description="Valeur totale du portefeuille à cette date. Les versements et retraits renseignés ci-dessous sont pris en compte séparément."
            value={endValue}
            onChange={setEndValue}
          />
        </div>
        <div className="mt-6 grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-foreground dark:text-white">
              Apports et retraits
            </h3>
            <Button
              type="button"
              variant="secondary"
              onClick={() =>
                setFlows((currentFlows) => [
                  ...currentFlows,
                  createPeriodFlowRow(),
                ])
              }
            >
              <Plus aria-hidden="true" /> Ajouter une ligne
            </Button>
          </div>
          {flows.map((flow) => (
            <PeriodFlowFields
              key={flow.id}
              flow={flow}
              onChange={(nextFlow) =>
                setFlows((currentFlows) =>
                  currentFlows.map((currentFlow) =>
                    currentFlow.id === flow.id ? nextFlow : currentFlow,
                  ),
                )
              }
              onRemove={() =>
                setFlows((currentFlows) =>
                  currentFlows.filter(
                    (currentFlow) => currentFlow.id !== flow.id,
                  ),
                )
              }
            />
          ))}
        </div>
        <FormActions onExample={() => resetForm()} onReset={resetForm} />
      </CalculatorFormShell>

      <PeriodPerformanceResults
        focus={focus}
        onShowTwr={() => setShowTwr(true)}
        parsedInput={parsedInput}
      />
      <ScenarioActionPanel
        csvRows={buildPeriodCsvRows(parsedInput)}
        fileBaseName={
          focus === 'modified-dietz'
            ? 'modified-dietz'
            : 'performance-portefeuille'
        }
        methodLabel={
          focus === 'modified-dietz'
            ? 'Modified Dietz'
            : 'Performance portefeuille'
        }
        scenario={{
          endDate,
          endValue,
          flows,
          mode: focus === 'modified-dietz' ? 'modified-dietz' : 'global',
          startDate,
          startValue,
        }}
        shareSummary={buildPeriodShareSummary(focus, parsedInput)}
      />

      {showTwr ? <TwrSubperiodForm initiallyOpen /> : null}
    </div>
  );
}

function PeriodPerformanceResults({
  focus,
  onShowTwr,
  parsedInput,
}: {
  focus: 'global' | 'modified-dietz';
  onShowTwr: () => void;
  parsedInput: ReturnType<typeof parsePeriodInput>;
}) {
  const modifiedDietzResult = parsedInput
    ? calculatePublicModifiedDietz(parsedInput)
    : null;
  const xirrResult =
    parsedInput && focus === 'global'
      ? calculatePublicXirrFromPeriodForm(parsedInput)
      : null;
  const isAnnualPeriod =
    parsedInput !== null &&
    isCalendarYear(parsedInput.startDate, parsedInput.endDate);
  const isGlobal = focus === 'global';

  return (
    <>
      <GlobalFinancialSummaryBlock input={parsedInput} isGlobal={isGlobal} />
      <section aria-label="Résultats" className="grid gap-4 lg:grid-cols-3">
        <ModifiedDietzResultCard
          isAnnualPeriod={isAnnualPeriod}
          result={modifiedDietzResult}
          startDate={parsedInput?.startDate ?? null}
          endDate={parsedInput?.endDate ?? null}
        />
        <GlobalResultCards
          isGlobal={isGlobal}
          onShowTwr={onShowTwr}
          xirrResult={xirrResult}
        />
      </section>
      <GlobalIndicatorNotice isGlobal={isGlobal} />
      <ModifiedDietzDetailsBlock
        input={parsedInput}
        result={modifiedDietzResult}
      />
    </>
  );
}

function GlobalFinancialSummaryBlock({
  input,
  isGlobal,
}: {
  input: ReturnType<typeof parsePeriodInput>;
  isGlobal: boolean;
}) {
  return isGlobal && input ? <GlobalFinancialSummary input={input} /> : null;
}

function GlobalResultCards({
  isGlobal,
  onShowTwr,
  xirrResult,
}: {
  isGlobal: boolean;
  onShowTwr: () => void;
  xirrResult: ReturnType<typeof calculatePublicXirrFromPeriodForm> | null;
}) {
  return isGlobal ? (
    <>
      <XirrResultCard result={xirrResult} />
      <TwrUnavailableCard onShowTwr={onShowTwr} />
    </>
  ) : null;
}

function GlobalIndicatorNotice({ isGlobal }: { isGlobal: boolean }) {
  return isGlobal ? (
    <p className="text-sm leading-6 text-muted-foreground">
      Ces indicateurs répondent à des questions différentes et ne doivent pas
      être additionnés ni comparés comme des résultats équivalents.
    </p>
  ) : null;
}

function ModifiedDietzDetailsBlock({
  input,
  result,
}: {
  input: ReturnType<typeof parsePeriodInput>;
  result: ReturnType<typeof calculatePublicModifiedDietz> | null;
}) {
  if (!input || result?.status !== 'complete') {
    return null;
  }

  return (
    <>
      <ModifiedDietzTimeline input={input} />
      <ModifiedDietzCalculationDetails input={input} result={result} />
    </>
  );
}

function TwrUnavailableCard({ onShowTwr }: { onShowTwr: () => void }) {
  return (
    <Card className="px-5 py-5">
      <CardTitle size="lg">Performance hors effet des flux</CardTitle>
      <p className="mt-2 text-sm font-medium text-accent">
        TWR calculable avec les valorisations nécessaires
      </p>
      <CardDescription className="mt-3">
        Le TWR nécessite des valorisations autour de chaque versement ou
        retrait. Patriviz ne déduit pas silencieusement une valorisation de
        marché qui n’a pas été fournie.
      </CardDescription>
      <Button
        type="button"
        className="mt-5"
        variant="secondary"
        onClick={onShowTwr}
      >
        Compléter les valorisations pour calculer le TWR
      </Button>
    </Card>
  );
}

function GlobalFinancialSummary({
  input,
}: {
  input: NonNullable<ReturnType<typeof parsePeriodInput>>;
}) {
  const deposits = sumPeriodFlows(input.flows, 'deposit');
  const withdrawals = sumPeriodFlows(input.flows, 'withdrawal');
  const netFlow = deposits - withdrawals;
  const grossVariation = input.endValue - input.startValue;

  return (
    <Card className="px-5 py-5">
      <CardTitle size="lg">Synthèse financière</CardTitle>
      <CardDescription className="mt-3">
        La variation brute inclut à la fois l’évolution des investissements et
        les sommes ajoutées ou retirées.
      </CardDescription>
      <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <SummaryMetric label="Valeur initiale" value={input.startValue} />
        <SummaryMetric label="Total des versements" value={deposits} />
        <SummaryMetric label="Total des retraits" value={withdrawals} />
        <SummaryMetric label="Flux net" value={netFlow} />
        <SummaryMetric label="Valeur finale" value={input.endValue} />
        <SummaryMetric label="Variation brute" value={grossVariation} />
      </dl>
      <FlowWaterfallChart
        endValue={input.endValue}
        startValue={input.startValue}
        totalDeposits={deposits}
        totalWithdrawals={withdrawals}
      />
    </Card>
  );
}

function SummaryMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border bg-background/45 px-4 py-3">
      <dt className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1 font-mono text-lg font-semibold text-foreground dark:text-white">
        {MONEY_FORMATTER.format(value)}
      </dd>
    </div>
  );
}

function ModifiedDietzTimeline({
  input,
}: {
  input: NonNullable<ReturnType<typeof parsePeriodInput>>;
}) {
  const rows = getModifiedDietzDetailRows(input);

  return (
    <figure className="rounded-xl border border-border bg-card px-5 py-5">
      <figcaption className="font-semibold text-foreground dark:text-white">
        Chronologie des flux et poids temporels
      </figcaption>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">
        Cette timeline représente les dates et les poids des flux, pas une
        évolution quotidienne inventée du portefeuille.
      </p>
      <div aria-hidden="true" className="mt-5 grid gap-3">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{SHORT_DATE_FORMATTER.format(input.startDate)}</span>
          <span>{SHORT_DATE_FORMATTER.format(input.endDate)}</span>
        </div>
        <div className="h-2 rounded-full bg-muted" />
        {rows.map((row) => (
          <div
            key={`${row.date.toISOString()}-${row.amount}`}
            className="grid gap-2 rounded-lg border border-border bg-background/45 px-3 py-3 text-sm sm:grid-cols-[1fr_auto]"
          >
            <span>
              {row.kind === 'deposit' ? 'Versement' : 'Retrait'} de{' '}
              {MONEY_FORMATTER.format(row.amount)} le{' '}
              {SHORT_DATE_FORMATTER.format(row.date)}
            </span>
            <span className="font-mono">
              poids {formatDecimalPercent(row.weight)}
            </span>
          </div>
        ))}
      </div>
      <table className="sr-only">
        <caption>Données du graphique Modified Dietz</caption>
        <tbody>
          {rows.map((row) => (
            <tr key={`${row.date.toISOString()}-${row.amount}`}>
              <th scope="row">
                {row.kind === 'deposit' ? 'Versement' : 'Retrait'}
              </th>
              <td>{DATE_FORMATTER.format(row.date)}</td>
              <td>{MONEY_FORMATTER.format(row.amount)}</td>
              <td>{formatDecimalPercent(row.weight)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

function ModifiedDietzCalculationDetails({
  input,
  result,
}: {
  input: NonNullable<ReturnType<typeof parsePeriodInput>>;
  result: Extract<
    ReturnType<typeof calculatePublicModifiedDietz>,
    { status: 'complete' }
  >;
}) {
  const rows = getModifiedDietzDetailRows(input);

  return (
    <details className="rounded-xl border border-border bg-card px-5 py-5">
      <summary className="cursor-pointer list-none font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/60 dark:text-white [&::-webkit-details-marker]:hidden">
        Voir le détail du calcul
      </summary>
      <div className="mt-5 overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-2 pr-4">Date</th>
              <th className="py-2 pr-4">Type</th>
              <th className="py-2 pr-4">Montant</th>
              <th className="py-2 pr-4">Jours restants</th>
              <th className="py-2 pr-4">Poids temporel</th>
              <th className="py-2 pr-4">Contribution au dénominateur</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={`${row.date.toISOString()}-${row.amount}`}
                className="border-t border-border"
              >
                <td className="py-2 pr-4">{DATE_FORMATTER.format(row.date)}</td>
                <td className="py-2 pr-4">
                  {row.kind === 'deposit' ? 'Versement' : 'Retrait'}
                </td>
                <td className="py-2 pr-4">
                  {MONEY_FORMATTER.format(row.amount)}
                </td>
                <td className="py-2 pr-4">{row.remainingDays}</td>
                <td className="py-2 pr-4">
                  {formatDecimalPercent(row.weight)}
                </td>
                <td className="py-2 pr-4">
                  {MONEY_FORMATTER.format(row.denominatorContribution)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="mt-5 grid gap-3 sm:grid-cols-3">
        <SummaryMetric
          label="Gain ou perte hors flux"
          value={result.gainLossAmount.toNumber()}
        />
        <SummaryMetric
          label="Dénominateur pondéré"
          value={result.denominator.toNumber()}
        />
        <div className="rounded-xl border border-border bg-background/45 px-4 py-3">
          <dt className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
            Résultat final
          </dt>
          <dd className="mt-1 font-mono text-lg font-semibold text-foreground dark:text-white">
            {PERCENT_FORMATTER.format(result.performanceRate)}
          </dd>
        </div>
      </dl>
    </details>
  );
}

function FlowWaterfallChart({
  endValue,
  startValue,
  totalDeposits,
  totalWithdrawals,
}: {
  endValue: number;
  startValue: number;
  totalDeposits: number;
  totalWithdrawals: number;
}) {
  const items = [
    { label: 'Valeur initiale', value: startValue },
    { label: 'Versements', value: totalDeposits },
    { label: 'Retraits', value: -totalWithdrawals },
    { label: 'Valeur finale', value: endValue },
  ];
  const maxAbsValue = Math.max(...items.map((item) => Math.abs(item.value)), 1);

  return (
    <figure className="mt-6 rounded-xl border border-border bg-background/45 px-4 py-4">
      <figcaption className="font-semibold text-foreground dark:text-white">
        Visualisation des flux saisis
      </figcaption>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">
        Cette représentation montre uniquement les valeurs et flux renseignés,
        sans tracer de courbe de performance fictive.
      </p>
      <div aria-hidden="true" className="mt-4 grid gap-3 sm:grid-cols-4">
        {items.map((item) => {
          const width = `${Math.max(12, (Math.abs(item.value) / maxAbsValue) * 100)}%`;

          return (
            <div key={item.label} className="grid gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                {item.label}
              </span>
              <div className="flex h-12 items-center rounded-lg border border-border bg-card px-2">
                <span className="h-5 rounded-md bg-accent" style={{ width }} />
              </div>
              <span className="font-mono text-sm">
                {MONEY_FORMATTER.format(item.value)}
              </span>
            </div>
          );
        })}
      </div>
      <table className="sr-only">
        <caption>Données du graphique de synthèse</caption>
        <tbody>
          {items.map((item) => (
            <tr key={item.label}>
              <th scope="row">{item.label}</th>
              <td>{MONEY_FORMATTER.format(item.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

function XirrCashFlowForm() {
  const [initialState] = useState(getInitialXirrState);
  const [flows, setFlows] = useState<XirrFlowRow[]>(initialState.flows);
  const [loadedFromLink, setLoadedFromLink] = useState(
    initialState.loadedFromLink,
  );
  const parsedFlows = useMemo(() => parseXirrFlows(flows), [flows]);
  const hasFinalValue =
    parsedFlows?.some((flow) => flow.kind === 'final_value') ?? false;
  const result =
    parsedFlows && hasFinalValue
      ? calculatePublicXirrFromSpecializedForm(parsedFlows)
      : null;

  return (
    <div className="grid gap-6">
      {loadedFromLink ? (
        <SharedScenarioNotice
          onReset={() => {
            setFlows(TRI_EXAMPLE);
            setLoadedFromLink(false);
          }}
        />
      ) : null}
      <CalculatorFormShell
        description="Saisissez des investissements, des retraits ou revenus, puis la valeur finale comme montant récupéré."
        title="Flux datés vus par l’investisseur"
      >
        <div className="grid gap-3">
          {flows.map((flow) => (
            <XirrFlowFields
              key={flow.id}
              flow={flow}
              onChange={(nextFlow) =>
                setFlows((currentFlows) =>
                  currentFlows.map((currentFlow) =>
                    currentFlow.id === flow.id ? nextFlow : currentFlow,
                  ),
                )
              }
              onRemove={() =>
                setFlows((currentFlows) =>
                  currentFlows.filter(
                    (currentFlow) => currentFlow.id !== flow.id,
                  ),
                )
              }
            />
          ))}
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              setFlows((currentFlows) => [...currentFlows, createXirrFlowRow()])
            }
          >
            <Plus aria-hidden="true" /> Ajouter un flux
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setFlows(TRI_EXAMPLE)}
          >
            <RotateCcw aria-hidden="true" /> Utiliser un exemple
          </Button>
        </div>
      </CalculatorFormShell>
      {!hasFinalValue ? (
        <Card className="px-5 py-5">
          <CardTitle size="lg">Valeur finale requise</CardTitle>
          <CardDescription className="mt-3">
            Ajoutez une ligne “Valeur finale du portefeuille” pour que le TRI
            mesure la période complète. Un retrait ou un revenu n’est pas
            considéré silencieusement comme valeur finale.
          </CardDescription>
        </Card>
      ) : null}
      <XirrResultCard result={result} />
      {parsedFlows ? (
        <>
          <XirrFinancialSummary flows={parsedFlows} result={result} />
          <XirrFlowTimeline flows={parsedFlows} />
        </>
      ) : null}
      <InterpretedFlowsTable flows={parsedFlows ?? []} />
      <ScenarioActionPanel
        csvRows={buildXirrCsvRows(parsedFlows)}
        fileBaseName="tri-portefeuille"
        methodLabel="TRI portefeuille"
        scenario={{ mode: 'tri', xirrFlows: flows }}
        shareSummary={buildXirrShareSummary(result)}
      />
    </div>
  );
}

function TwrSubperiodForm({ initiallyOpen }: { initiallyOpen: boolean }) {
  const [initialState] = useState(getInitialTwrState);
  const [initialDate, setInitialDate] = useState(initialState.initialDate);
  const [initialValue, setInitialValue] = useState(initialState.initialValue);
  const [steps, setSteps] = useState<TwrStepRow[]>(initialState.steps);
  const [loadedFromLink, setLoadedFromLink] = useState(
    initialState.loadedFromLink,
  );
  const parsedInput = useMemo(
    () => parseTwrInput(initialDate, initialValue, steps),
    [initialDate, initialValue, steps],
  );
  const result = parsedInput ? calculatePublicTwr(parsedInput) : null;

  if (!initiallyOpen) {
    return null;
  }

  return (
    <div className="grid gap-6">
      {loadedFromLink ? (
        <SharedScenarioNotice
          onReset={() => {
            setInitialDate(TWR_EXAMPLE.initialDate);
            setInitialValue(TWR_EXAMPLE.initialValue);
            setSteps(TWR_EXAMPLE.steps);
            setLoadedFromLink(false);
          }}
        />
      ) : null}
      <CalculatorFormShell
        description="Chaque bloc décrit une étape chronologique autour d’un versement ou retrait. Les valeurs avant et après flux évitent de confondre apport et performance de marché."
        title="Valorisations nécessaires au TWR"
      >
        <div className="grid gap-4 md:grid-cols-2">
          <TextField
            label="Date de début de la première période"
            type="date"
            value={initialDate}
            onChange={setInitialDate}
          />
          <TextField
            label="Valeur au début de la période"
            value={initialValue}
            onChange={setInitialValue}
          />
        </div>
        <div className="mt-6 grid gap-4">
          {steps.map((step, index) => (
            <TwrStepFields
              currentStartDate={
                index === 0 ? initialDate : (steps[index - 1]?.endDate ?? '')
              }
              index={index}
              key={step.id}
              previousEndValue={
                index === 0 ? initialValue : steps[index - 1]?.endValue
              }
              step={step}
              onChange={(nextStep) =>
                setSteps((currentSteps) =>
                  currentSteps.map((currentStep) =>
                    currentStep.id === step.id ? nextStep : currentStep,
                  ),
                )
              }
              onRemove={() =>
                setSteps((currentSteps) =>
                  currentSteps.filter(
                    (currentStep) => currentStep.id !== step.id,
                  ),
                )
              }
            />
          ))}
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              setSteps((currentSteps) => [...currentSteps, createTwrStepRow()])
            }
          >
            <Plus aria-hidden="true" /> Ajouter une étape
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setInitialDate(TWR_EXAMPLE.initialDate);
              setInitialValue(TWR_EXAMPLE.initialValue);
              setSteps(TWR_EXAMPLE.steps);
            }}
          >
            <RotateCcw aria-hidden="true" /> Utiliser un exemple
          </Button>
        </div>
      </CalculatorFormShell>
      {result?.status === 'available' ? (
        <TwrPeriodReturnChart periodReturns={result.periodReturns} />
      ) : null}
      <Card className="px-5 py-5">
        <CardTitle size="lg">Performance hors effet des flux</CardTitle>
        <p className="mt-2 text-sm font-medium text-accent">
          TWR calculable avec les valorisations nécessaires
        </p>
        <ResultValue
          status={result?.status}
          value={result?.status === 'available' ? result.value : null}
        />
        <CardDescription className="mt-3">
          Le calcul chaîne les rendements entre valorisations fournies. Il ne
          remplace pas une approximation si les valeurs autour des flux
          manquent.
        </CardDescription>
        {result?.status === 'available' ? (
          <TwrReturnBreakdown periodReturns={result.periodReturns} />
        ) : null}
      </Card>
      <ScenarioActionPanel
        csvRows={buildTwrCsvRows(parsedInput, result)}
        fileBaseName="twr"
        methodLabel="TWR"
        scenario={{ initialDate, initialValue, mode: 'twr', steps }}
        shareSummary={buildTwrShareSummary(result)}
      />
    </div>
  );
}

function ModifiedDietzResultCard({
  endDate,
  isAnnualPeriod,
  result,
  startDate,
}: {
  endDate: Date | null;
  isAnnualPeriod: boolean;
  result: ReturnType<typeof calculatePublicModifiedDietz> | null;
  startDate: Date | null;
}) {
  return (
    <Card className="px-5 py-5">
      <CardTitle size="lg">
        {isAnnualPeriod && startDate
          ? `Performance annuelle ${startDate.getUTCFullYear()}`
          : 'Performance sur la période'}
      </CardTitle>
      <p className="mt-2 text-sm font-medium text-accent">
        Méthode Modified Dietz
      </p>
      <ResultValue
        status={result?.status}
        value={result?.status === 'complete' ? result.performanceRate : null}
      />
      {startDate && endDate ? (
        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          Du {DATE_FORMATTER.format(startDate)} au{' '}
          {DATE_FORMATTER.format(endDate)}.
        </p>
      ) : null}
      <CardDescription className="mt-3">
        Cette performance pondère les apports et retraits selon leur date. Elle
        n’est pas annualisée silencieusement.
      </CardDescription>
    </Card>
  );
}

function XirrResultCard({
  result,
}: {
  result: ReturnType<typeof calculatePublicXirrFromPeriodForm> | null;
}) {
  if (result?.status === 'ambiguous_sign_changes') {
    return <AmbiguousXirrCard />;
  }

  return (
    <Card className="px-5 py-5">
      <CardTitle size="lg">Rendement personnel annualisé</CardTitle>
      <p className="mt-2 text-sm font-medium text-accent">
        TRI à dates irrégulières / XIRR
      </p>
      <ResultValue
        status={result?.status}
        value={result?.status === 'available' ? result.value : null}
      />
      <XirrDurationNote periodDays={result?.periodDays} />
      <ShortPeriodXirrWarning result={result} />
      <CardDescription className="mt-3">
        Sur la page globale, la valeur initiale et les apports sont convertis en
        flux négatifs, tandis que les retraits et la valeur finale deviennent
        des flux positifs.
      </CardDescription>
    </Card>
  );
}

function XirrFinancialSummary({
  flows,
  result,
}: {
  flows: readonly PublicXirrFlow[];
  result: ReturnType<typeof calculatePublicXirrFromPeriodForm> | null;
}) {
  const invested = flows.reduce(
    (total, flow) => total + (flow.kind === 'investment' ? flow.amount : 0),
    0,
  );
  const recoveredWithoutFinalValue = flows.reduce(
    (total, flow) =>
      total +
      (flow.kind === 'withdrawal' || flow.kind === 'income' ? flow.amount : 0),
    0,
  );
  const finalValue = flows.reduce(
    (total, flow) => total + (flow.kind === 'final_value' ? flow.amount : 0),
    0,
  );
  const nominalGainLoss = recoveredWithoutFinalValue + finalValue - invested;

  return (
    <Card className="px-5 py-5">
      <CardTitle size="lg">Repères du scénario</CardTitle>
      <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <SummaryMetric label="Total investi" value={invested} />
        <SummaryMetric
          label="Récupéré hors valeur finale"
          value={recoveredWithoutFinalValue}
        />
        <SummaryMetric label="Valeur finale" value={finalValue} />
        <SummaryMetric label="Gain ou perte nominal" value={nominalGainLoss} />
        <div className="rounded-xl border border-border bg-background/45 px-4 py-3">
          <dt className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
            TRI/XIRR annualisé
          </dt>
          <dd className="mt-1 font-mono text-lg font-semibold text-foreground dark:text-white">
            {result?.status === 'available'
              ? PERCENT_FORMATTER.format(result.value)
              : 'Non calculable'}
          </dd>
        </div>
        <div className="rounded-xl border border-border bg-background/45 px-4 py-3">
          <dt className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
            Durée mesurée
          </dt>
          <dd className="mt-1 font-mono text-lg font-semibold text-foreground dark:text-white">
            {result?.periodDays ?? '—'} jours
          </dd>
        </div>
      </dl>
    </Card>
  );
}

function XirrFlowTimeline({ flows }: { flows: readonly PublicXirrFlow[] }) {
  const items = flows.toSorted(
    (left, right) => left.date.getTime() - right.date.getTime(),
  );
  const maxAmount = Math.max(...items.map((item) => item.amount), 1);

  return (
    <figure className="rounded-xl border border-border bg-card px-5 py-5">
      <figcaption className="font-semibold text-foreground dark:text-white">
        Timeline des flux investisseur
      </figcaption>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">
        Les investissements sont placés sous l’axe. Les retraits, revenus et la
        valeur finale sont placés au-dessus.
      </p>
      <div aria-hidden="true" className="mt-5 grid gap-3">
        {items.map((flow, index) => {
          const isInvestment = flow.kind === 'investment';
          const barWidth = `${Math.max(10, (flow.amount / maxAmount) * 100)}%`;

          return (
            <div
              key={`${flow.date.toISOString()}-${index}`}
              className="grid gap-2 rounded-lg border border-border bg-background/45 px-3 py-3"
            >
              <div className="flex items-center justify-between gap-3 text-sm">
                <span>{getXirrNaturalLabel(flow.kind)}</span>
                <span className="font-mono">
                  {SHORT_DATE_FORMATTER.format(flow.date)}
                </span>
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <div
                  className={`h-3 rounded-full ${
                    isInvestment ? 'bg-muted-foreground' : 'bg-accent'
                  }`}
                  style={{ width: barWidth }}
                />
                <span className="font-mono text-sm">
                  {isInvestment ? '−' : '+'}
                  {MONEY_FORMATTER.format(flow.amount)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <table className="sr-only">
        <caption>Données de la timeline TRI</caption>
        <tbody>
          {items.map((flow, index) => (
            <tr key={`${flow.date.toISOString()}-${index}`}>
              <th scope="row">{getXirrNaturalLabel(flow.kind)}</th>
              <td>{DATE_FORMATTER.format(flow.date)}</td>
              <td>{MONEY_FORMATTER.format(flow.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

function AmbiguousXirrCard() {
  return (
    <Card className="px-5 py-5">
      <CardTitle size="lg">Résultat potentiellement ambigu</CardTitle>
      <CardDescription className="mt-3">
        La succession des investissements et des montants récupérés peut
        produire plusieurs taux mathématiquement possibles. Un TRI unique ne
        peut pas être interprété de manière fiable pour ces flux.
      </CardDescription>
    </Card>
  );
}

function TwrPeriodReturnChart({
  periodReturns,
}: {
  periodReturns: readonly number[];
}) {
  const maxAbsReturn = Math.max(
    ...periodReturns.map((periodReturn) => Math.abs(periodReturn)),
    0.01,
  );

  return (
    <figure className="rounded-xl border border-border bg-card px-5 py-5">
      <figcaption className="font-semibold text-foreground dark:text-white">
        Performances de chaque sous-période
      </figcaption>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">
        Le graphique utilise uniquement les performances calculées à partir des
        valorisations fournies.
      </p>
      <div aria-hidden="true" className="mt-5 grid gap-3">
        {periodReturns.map((periodReturn, index) => {
          const width = `${Math.max(8, (Math.abs(periodReturn) / maxAbsReturn) * 100)}%`;

          return (
            <div
              key={`${index}-${periodReturn}`}
              className="grid gap-2 rounded-lg border border-border bg-background/45 px-3 py-3"
            >
              <div className="flex items-center justify-between gap-3 text-sm">
                <span>Sous-période {index + 1}</span>
                <span className="font-mono">
                  {PERCENT_FORMATTER.format(periodReturn)}
                </span>
              </div>
              <div className="h-3 rounded-full bg-muted">
                <div className="h-3 rounded-full bg-accent" style={{ width }} />
              </div>
            </div>
          );
        })}
      </div>
      <table className="sr-only">
        <caption>Détail des performances TWR par sous-période</caption>
        <tbody>
          {periodReturns.map((periodReturn, index) => (
            <tr key={`${index}-${periodReturn}`}>
              <th scope="row">Sous-période {index + 1}</th>
              <td>{PERCENT_FORMATTER.format(periodReturn)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

function TwrReturnBreakdown({
  periodReturns,
}: {
  periodReturns: readonly number[];
}) {
  const compoundedReturn =
    periodReturns.reduce(
      (factor, periodReturn) => factor * (1 + periodReturn),
      1,
    ) - 1;

  return (
    <div className="mt-5 rounded-xl border border-border bg-background/45 px-4 py-4">
      <p className="font-semibold text-foreground dark:text-white">
        Décomposition du résultat
      </p>
      <ul className="mt-3 grid gap-2 text-sm leading-6">
        {periodReturns.map((periodReturn, index) => (
          <li
            key={`${index}-${periodReturn}`}
            className="flex items-center justify-between gap-3"
          >
            <span>Sous-période {index + 1}</span>
            <span className="font-mono">
              {PERCENT_FORMATTER.format(periodReturn)}
            </span>
          </li>
        ))}
        <li className="flex items-center justify-between gap-3 border-t border-border pt-2 font-semibold">
          <span>Performance TWR chaînée</span>
          <span className="font-mono">
            {PERCENT_FORMATTER.format(compoundedReturn)}
          </span>
        </li>
      </ul>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        Le TWR total résulte du chaînage géométrique des performances de chaque
        sous-période.
      </p>
    </div>
  );
}

function XirrDurationNote({
  periodDays,
}: {
  periodDays: number | null | undefined;
}) {
  if (periodDays === null || periodDays === undefined) {
    return null;
  }

  return (
    <p className="mt-2 text-xs leading-5 text-muted-foreground">
      Durée mesurée : {periodDays} jours.
    </p>
  );
}

function ShortPeriodXirrWarning({
  result,
}: {
  result: ReturnType<typeof calculatePublicXirrFromPeriodForm> | null;
}) {
  if (
    result?.status !== 'available' ||
    result.periodDays === null ||
    result.periodDays >= 365
  ) {
    return null;
  }

  return (
    <p className="mt-3 rounded-lg border border-app-divider-accent-soft bg-app-accent-muted px-3 py-3 text-sm leading-6 text-zinc-200">
      Ce taux annualise une période courte. Il peut amplifier fortement le
      résultat observé et doit être interprété avec prudence.
    </p>
  );
}

function ResultValue({
  status,
  value,
}: {
  status: string | undefined;
  value: number | null | undefined;
}) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return (
      <p className="mt-4 font-mono text-3xl font-semibold text-foreground tabular-nums dark:text-white">
        {PERCENT_FORMATTER.format(value)}
      </p>
    );
  }

  return (
    <p className="mt-4 text-sm font-medium text-muted-foreground">
      {status ? getUnavailableLabel(status) : 'Complétez les champs requis.'}
    </p>
  );
}

function PeriodFlowFields({
  flow,
  onChange,
  onRemove,
}: {
  flow: PeriodFlowRow;
  onChange: (flow: PeriodFlowRow) => void;
  onRemove: () => void;
}) {
  return (
    <div className="grid gap-3 rounded-xl border border-border bg-background/45 p-3 md:grid-cols-[1fr_1fr_1fr_auto]">
      <TextField
        label="Date"
        type="date"
        value={flow.date}
        onChange={(date) => onChange({ ...flow, date })}
      />
      <SelectField
        label="Type"
        options={[
          { label: 'Versement', value: 'deposit' },
          { label: 'Retrait', value: 'withdrawal' },
        ]}
        value={flow.kind}
        onChange={(kind) =>
          onChange({ ...flow, kind: kind as PublicPeriodFlowKind })
        }
      />
      <TextField
        label="Montant"
        value={flow.amount}
        onChange={(amount) => onChange({ ...flow, amount })}
      />
      <RemoveButton onRemove={onRemove} />
    </div>
  );
}

function XirrFlowFields({
  flow,
  onChange,
  onRemove,
}: {
  flow: XirrFlowRow;
  onChange: (flow: XirrFlowRow) => void;
  onRemove: () => void;
}) {
  return (
    <div className="grid gap-3 rounded-xl border border-border bg-background/45 p-3 md:grid-cols-[1fr_1fr_1fr_auto]">
      <TextField
        label="Date"
        type="date"
        value={flow.date}
        onChange={(date) => onChange({ ...flow, date })}
      />
      <SelectField
        label="Type"
        options={[
          { label: 'Argent investi', value: 'investment' },
          { label: 'Retrait', value: 'withdrawal' },
          { label: 'Revenu', value: 'income' },
          { label: 'Valeur finale du portefeuille', value: 'final_value' },
        ]}
        value={flow.kind}
        onChange={(kind) =>
          onChange({ ...flow, kind: kind as PublicXirrFlowKind })
        }
      />
      <TextField
        label="Montant"
        value={flow.amount}
        onChange={(amount) => onChange({ ...flow, amount })}
      />
      <RemoveButton onRemove={onRemove} />
    </div>
  );
}

function TwrStepFields({
  currentStartDate,
  index,
  onChange,
  onRemove,
  previousEndValue,
  step,
}: {
  currentStartDate: string;
  index: number;
  onChange: (step: TwrStepRow) => void;
  onRemove: () => void;
  previousEndValue: string | undefined;
  step: TwrStepRow;
}) {
  const effectiveStartValue =
    index > 0 && !step.overrideStartValue
      ? (previousEndValue ?? '')
      : step.startValue;
  const startDateDescription = getTwrStartDateDescription(index);
  const startValueDescription = getTwrStartValueDescription(
    index,
    step.overrideStartValue,
  );
  const beforeValue = parsePublicAmount(step.valueBeforeFlow);
  const flowAmount = parsePublicAmount(step.flowAmount);
  const automaticAfterValue =
    beforeValue !== null && flowAmount !== null
      ? calculateValueAfterExternalFlow({
          amount: flowAmount,
          kind: step.flowKind,
          valueBeforeFlow: beforeValue,
        })
      : null;

  return (
    <fieldset className="rounded-xl border border-border bg-background/45 p-4">
      <legend className="px-1 text-sm font-semibold text-foreground dark:text-white">
        Étape chronologique {index + 1}
      </legend>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        La valeur initiale reprend la fin de l’étape précédente. La valeur juste
        après flux est calculée automatiquement à partir du flux.
      </p>
      <ol className="mt-4 grid gap-3 rounded-xl border border-border bg-card px-4 py-4 text-sm md:grid-cols-6">
        {getTwrTimelineLabels(step.flowKind).map((label, itemIndex) => (
          <li key={label} className="relative grid gap-1">
            <span className="font-semibold text-foreground dark:text-white">
              {itemIndex + 1}. {label}
            </span>
            <span className="text-muted-foreground">
              {itemIndex === 1
                ? 'Performance mesurée'
                : itemIndex === 3
                  ? 'Flux externe'
                  : 'Valorisation'}
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <TextField
          label="Date de début de cette étape"
          type="date"
          readOnly
          description={startDateDescription}
          value={currentStartDate}
          onChange={() => undefined}
        />
        <TextField
          label="Valeur au début de cette étape"
          readOnly={index > 0 && !step.overrideStartValue}
          description={startValueDescription}
          value={effectiveStartValue}
          onChange={(startValue) => onChange({ ...step, startValue })}
        />
        {index > 0 ? (
          <Button
            type="button"
            variant="ghost"
            className="justify-self-start"
            onClick={() =>
              onChange({
                ...step,
                overrideStartValue: !step.overrideStartValue,
                startValue: effectiveStartValue,
              })
            }
          >
            {getTwrStartOverrideLabel(step.overrideStartValue)}
          </Button>
        ) : null}
        <TextField
          label="Date du versement ou retrait"
          type="date"
          value={step.flowDate}
          onChange={(flowDate) => onChange({ ...step, flowDate })}
        />
        <TextField
          label="Valeur juste avant le versement ou retrait"
          value={step.valueBeforeFlow}
          onChange={(valueBeforeFlow) => onChange({ ...step, valueBeforeFlow })}
        />
        <SelectField
          label="Type de flux"
          options={[
            { label: 'Versement', value: 'contribution' },
            { label: 'Retrait', value: 'withdrawal' },
          ]}
          value={step.flowKind}
          onChange={(flowKind) =>
            onChange({
              ...step,
              flowKind: flowKind as PeriodPerformanceFlowKind,
            })
          }
        />
        <TextField
          label="Montant du flux"
          value={step.flowAmount}
          onChange={(flowAmount) => onChange({ ...step, flowAmount })}
        />
        <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm leading-6 text-muted-foreground">
          <span className="block text-xs font-medium uppercase tracking-[0.14em] text-accent">
            Valeur juste après flux
          </span>
          <span className="mt-1 block font-mono text-base text-foreground dark:text-white">
            {automaticAfterValue === null
              ? 'À compléter'
              : MONEY_FORMATTER.format(automaticAfterValue)}
          </span>
          <span className="mt-1 block text-xs">
            Cette valeur est calculée automatiquement à partir du flux.
          </span>
        </div>
        <Button
          type="button"
          variant="ghost"
          className="justify-self-start"
          onClick={() =>
            onChange({ ...step, overrideAfterFlow: !step.overrideAfterFlow })
          }
        >
          {getTwrAfterFlowOverrideLabel(step.overrideAfterFlow)}
        </Button>
        {step.overrideAfterFlow ? (
          <TextField
            label="Valeur après flux personnalisée"
            description="À utiliser pour frais, arrondis ou mouvements simultanés."
            value={step.valueAfterFlow}
            onChange={(valueAfterFlow) => onChange({ ...step, valueAfterFlow })}
          />
        ) : null}
        <TextField
          label="Date de fin de cette sous-période"
          type="date"
          value={step.endDate}
          onChange={(endDate) => onChange({ ...step, endDate })}
        />
        <TextField
          label="Valeur à la fin de la période suivante"
          value={step.endValue}
          onChange={(endValue) => onChange({ ...step, endValue })}
        />
      </div>
      <div className="mt-4">
        <RemoveButton onRemove={onRemove} />
      </div>
    </fieldset>
  );
}

function CalculatorFormShell({
  children,
  description,
  title,
}: {
  children: ReactNode;
  description: string;
  title: string;
}) {
  return (
    <Card className="px-5 py-5 sm:px-6 sm:py-6">
      <CardTitle size="lg">{title}</CardTitle>
      <CardDescription className="mt-3">{description}</CardDescription>
      <div className="mt-6">{children}</div>
    </Card>
  );
}

function SharedScenarioNotice({ onReset }: { onReset: () => void }) {
  return (
    <Card className="border-app-divider-accent-soft bg-app-accent-muted px-5 py-5 text-zinc-100">
      <CardTitle size="lg">Scénario chargé depuis un lien partagé</CardTitle>
      <p className="mt-3 text-sm leading-6 text-zinc-200">
        Les montants et les dates proviennent de l’URL. Le résultat est
        recalculé localement par Patriviz à partir des champs affichés.
      </p>
      <Button
        type="button"
        className="mt-4"
        variant="secondary"
        onClick={onReset}
      >
        Réinitialiser
      </Button>
    </Card>
  );
}

function TextField({
  description,
  label,
  onChange,
  readOnly = false,
  type = 'text',
  value,
}: {
  description?: string | undefined;
  label: string;
  onChange: (value: string) => void;
  readOnly?: boolean;
  type?: 'date' | 'text';
  value: string;
}) {
  const descriptionId = description
    ? `${label.toLowerCase().replace(/[^a-z0-9]+/gu, '-')}-help`
    : undefined;

  return (
    <label className="grid gap-1.5 text-sm font-medium text-foreground dark:text-white">
      {label}
      <Input
        aria-describedby={descriptionId}
        inputMode={type === 'text' ? 'decimal' : undefined}
        readOnly={readOnly}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {description ? (
        <span
          id={descriptionId}
          className="text-xs leading-5 text-muted-foreground"
        >
          {description}
        </span>
      ) : null}
    </label>
  );
}

function SelectField({
  label,
  onChange,
  options,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  options: readonly { label: string; value: string }[];
  value: string;
}) {
  return (
    <label className="grid gap-1.5 text-sm font-medium text-foreground dark:text-white">
      {label}
      <select
        className="flex w-full rounded-xl border border-input bg-transparent px-4 py-[0.6875rem] text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:text-white"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function RemoveButton({ onRemove }: { onRemove: () => void }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label="Supprimer la ligne"
      onClick={onRemove}
    >
      <Trash2 aria-hidden="true" />
    </Button>
  );
}

function FormActions({
  onExample,
  onReset,
}: {
  onExample: () => void;
  onReset: () => void;
}) {
  return (
    <div className="mt-6 flex flex-wrap gap-3">
      <Button type="button" variant="secondary" onClick={onExample}>
        Utiliser un exemple
      </Button>
      <Button type="button" variant="outline" onClick={onReset}>
        <RotateCcw aria-hidden="true" /> Réinitialiser
      </Button>
    </div>
  );
}

function ScenarioActionPanel({
  csvRows,
  fileBaseName,
  methodLabel,
  scenario,
  shareSummary,
}: {
  csvRows: readonly string[][];
  fileBaseName: string;
  methodLabel: string;
  scenario: CalculatorScenario;
  shareSummary: string;
}) {
  const [message, setMessage] = useState<string | null>(null);

  function handleCsvExport() {
    downloadTextFile(
      `${fileBaseName}-${getTodayFileDate()}.csv`,
      toCsv(csvRows),
      'text/csv;charset=utf-8',
    );
    setMessage('Export CSV généré depuis les données affichées.');
  }

  function handlePdfExport() {
    const printWindow = window.open('', '_blank', 'noopener,noreferrer');

    if (!printWindow) {
      setMessage('La fenêtre PDF a été bloquée par le navigateur.');
      return;
    }

    printWindow.document.write(buildPrintableHtml(methodLabel, shareSummary));
    printWindow.document.close();
    printWindow.print();
    setMessage('Préparation PDF ouverte dans une fenêtre d’impression.');
  }

  async function handleCopySummary() {
    await navigator.clipboard?.writeText(shareSummary);
    setMessage('Résumé textuel copié.');
  }

  async function handleShareResult() {
    const url = new URL(window.location.href);
    url.searchParams.delete(SCENARIO_PARAM);

    if (navigator.share) {
      await navigator.share({
        text: shareSummary,
        title: methodLabel,
        url: url.toString(),
      });
      setMessage('Partage du résultat ouvert sans données monétaires.');
      return;
    }

    await navigator.clipboard?.writeText(url.toString());
    setMessage('Lien sans montants copié.');
  }

  async function handlePrefilledLink() {
    const confirmed = window.confirm(
      'Les montants et les dates seront inclus dans le lien. Toute personne disposant de ce lien pourra les consulter.',
    );

    if (!confirmed) {
      setMessage('Lien prérempli non créé.');
      return;
    }

    const encodedScenario = encodeScenario(scenario);

    if (!encodedScenario) {
      setMessage('Le scénario est trop volumineux pour être placé dans l’URL.');
      return;
    }

    const url = new URL(window.location.href);
    url.searchParams.set(SCENARIO_PARAM, encodedScenario);
    await navigator.clipboard?.writeText(url.toString());
    setMessage('Lien prérempli copié avec les données du scénario.');
  }

  function handleSave() {
    const savedScenario = {
      id: crypto.randomUUID(),
      methodLabel,
      name: `${methodLabel} — ${new Date().toLocaleString('fr-FR')}`,
      scenario,
      updatedAt: new Date().toISOString(),
    };
    const existingScenarios = readLocalScenarios();
    writeLocalScenarios(
      [savedScenario, ...existingScenarios].slice(0, MAX_LOCAL_SCENARIOS),
    );
    setMessage(
      'Scénario enregistré uniquement dans ce navigateur. Il peut être perdu si vous effacez les données du site ou changez d’appareil.',
    );
  }

  function handleDuplicate() {
    const savedScenario = {
      id: crypto.randomUUID(),
      methodLabel,
      name: 'Scénario B — copie',
      scenario,
      updatedAt: new Date().toISOString(),
    };
    const existingScenarios = readLocalScenarios();
    writeLocalScenarios(
      [savedScenario, ...existingScenarios].slice(0, MAX_LOCAL_SCENARIOS),
    );
    setMessage('Copie locale créée pour comparer une hypothèse.');
  }

  return (
    <Card className="px-5 py-5">
      <CardTitle size="lg">Exporter et partager</CardTitle>
      <CardDescription className="mt-3">
        Les actions publiques ne placent pas les montants dans l’URL. Le lien
        prérempli contenant les données demande une confirmation séparée.
      </CardDescription>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button type="button" variant="secondary" onClick={handleCsvExport}>
          <Download aria-hidden="true" /> Exporter le résultat
        </Button>
        <Button type="button" variant="outline" onClick={handlePdfExport}>
          <FileText aria-hidden="true" /> Préparer le PDF
        </Button>
        <Button type="button" variant="outline" onClick={handleShareResult}>
          <Share2 aria-hidden="true" /> Partager
        </Button>
        <Button type="button" variant="outline" onClick={handleCopySummary}>
          <Clipboard aria-hidden="true" /> Copier le résumé
        </Button>
        <Button type="button" variant="outline" onClick={handlePrefilledLink}>
          <Copy aria-hidden="true" /> Copier un lien prérempli
        </Button>
        <Button type="button" variant="outline" onClick={handleDuplicate}>
          <Copy aria-hidden="true" /> Dupliquer ce scénario
        </Button>
        <Button type="button" variant="outline" onClick={handleSave}>
          <Save aria-hidden="true" /> Enregistrer sur cet appareil
        </Button>
      </div>
      {message ? (
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          {message}
        </p>
      ) : null}
    </Card>
  );
}

function InterpretedFlowsTable({
  flows,
}: {
  flows: readonly PublicXirrFlow[];
}) {
  if (flows.length === 0) {
    return null;
  }

  return (
    <Card className="px-5 py-5">
      <CardTitle size="lg">Flux interprétés</CardTitle>
      <div className="mt-4 overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-2 pr-4">Date</th>
              <th className="py-2 pr-4">Saisie</th>
              <th className="py-2 pr-4">Convention TRI</th>
            </tr>
          </thead>
          <tbody>
            {flows.map((flow, index) => (
              <tr
                key={`${flow.date.toISOString()}-${index}`}
                className="border-t border-border"
              >
                <td className="py-2 pr-4">
                  {DATE_FORMATTER.format(flow.date)}
                </td>
                <td className="py-2 pr-4">
                  {MONEY_FORMATTER.format(flow.amount)}
                </td>
                <td className="py-2 pr-4">
                  {getXirrInterpretedConvention(flow.kind)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function parsePeriodInput(input: {
  endDate: string;
  endValue: string;
  flows: readonly PeriodFlowRow[];
  startDate: string;
  startValue: string;
}) {
  const startDate = parsePublicDate(input.startDate);
  const endDate = parsePublicDate(input.endDate);
  const startValue = parsePublicAmount(input.startValue);
  const endValue = parsePublicAmount(input.endValue);

  if (!startDate || !endDate || startValue === null || endValue === null) {
    return null;
  }

  const flows = input.flows.flatMap((flow): PublicPeriodFlow[] => {
    const date = parsePublicDate(flow.date);
    const amount = parsePublicAmount(flow.amount);

    return date && amount !== null ? [{ amount, date, kind: flow.kind }] : [];
  });

  return { endDate, endValue, flows, startDate, startValue };
}

function getPeriodExample(focus: 'global' | 'modified-dietz') {
  return focus === 'modified-dietz' ? DIETZ_EXAMPLE : GLOBAL_EXAMPLE;
}

function getInitialPeriodState(
  focus: 'global' | 'modified-dietz',
  example: typeof GLOBAL_EXAMPLE,
) {
  const scenario = readScenarioFromUrl(
    focus === 'modified-dietz' ? 'modified-dietz' : 'global',
  );

  return {
    endDate: scenario?.endDate ?? example.endDate,
    endValue: scenario?.endValue ?? example.endValue,
    flows: scenario?.flows ?? example.flows,
    loadedFromLink: Boolean(scenario),
    startDate: scenario?.startDate ?? example.startDate,
    startValue: scenario?.startValue ?? example.startValue,
  };
}

function getInitialXirrState() {
  const scenario = readScenarioFromUrl('tri');

  return {
    flows: scenario?.xirrFlows ?? TRI_EXAMPLE,
    loadedFromLink: Boolean(scenario),
  };
}

function getInitialTwrState() {
  const scenario = readScenarioFromUrl('twr');

  return {
    initialDate: scenario?.initialDate ?? TWR_EXAMPLE.initialDate,
    initialValue: scenario?.initialValue ?? TWR_EXAMPLE.initialValue,
    loadedFromLink: Boolean(scenario),
    steps: scenario?.steps ?? TWR_EXAMPLE.steps,
  };
}

function parseXirrFlows(flows: readonly XirrFlowRow[]) {
  const parsedFlows = flows.flatMap((flow): PublicXirrFlow[] => {
    const date = parsePublicDate(flow.date);
    const amount = parsePublicAmount(flow.amount);

    return date && amount !== null ? [{ amount, date, kind: flow.kind }] : [];
  });

  return parsedFlows.length === flows.length ? parsedFlows : null;
}

function parseTwrInput(
  initialDate: string,
  initialValue: string,
  steps: readonly TwrStepRow[],
) {
  const parsedInitialDate = parsePublicDate(initialDate);
  const parsedInitialValue = parsePublicAmount(initialValue);

  if (!parsedInitialDate || parsedInitialValue === null) {
    return null;
  }

  let currentStartDate = parsedInitialDate;
  let currentStartValue = parsedInitialValue;
  const parsedSteps = [];

  for (const step of steps) {
    const parsedStep = parseTwrStepRow(step, currentStartValue);

    if (!parsedStep || !isTwrStepChronological(currentStartDate, parsedStep)) {
      return null;
    }

    parsedSteps.push({
      endValue: parsedStep.endValue,
      flowAmount: parsedStep.flowAmount,
      flowKind: step.flowKind,
      startValue: parsedStep.startValue,
      valueAfterFlow: parsedStep.valueAfterFlow,
      valueBeforeFlow: parsedStep.valueBeforeFlow,
    });
    currentStartDate = parsedStep.endDate;
    currentStartValue = parsedStep.endValue;
  }

  return { initialValue: parsedInitialValue, steps: parsedSteps };
}

function parseTwrStepRow(step: TwrStepRow, currentStartValue: number) {
  const startValue = step.overrideStartValue
    ? parsePublicAmount(step.startValue)
    : currentStartValue;
  const valueBeforeFlow = parsePublicAmount(step.valueBeforeFlow);
  const flowAmount = parsePublicAmount(step.flowAmount);
  const endValue = parsePublicAmount(step.endValue);
  const flowDate = parsePublicDate(step.flowDate);
  const endDate = parsePublicDate(step.endDate);
  const valueAfterFlow = step.overrideAfterFlow
    ? parsePublicAmount(step.valueAfterFlow)
    : null;

  if (
    startValue === null ||
    valueBeforeFlow === null ||
    flowAmount === null ||
    endValue === null ||
    !flowDate ||
    !endDate ||
    (step.overrideAfterFlow && valueAfterFlow === null)
  ) {
    return null;
  }

  return {
    endDate,
    endValue,
    flowAmount,
    flowDate,
    startValue,
    valueAfterFlow,
    valueBeforeFlow,
  };
}

function isTwrStepChronological(
  currentStartDate: Date,
  step: { endDate: Date; flowDate: Date },
) {
  return (
    step.flowDate.getTime() >= currentStartDate.getTime() &&
    step.endDate.getTime() >= step.flowDate.getTime()
  );
}

function createPeriodFlowRow(): PeriodFlowRow {
  return {
    amount: '',
    date: '',
    id: crypto.randomUUID(),
    kind: 'deposit',
  };
}

function createXirrFlowRow(): XirrFlowRow {
  return {
    amount: '',
    date: '',
    id: crypto.randomUUID(),
    kind: 'investment',
  };
}

function createTwrStepRow(): TwrStepRow {
  return {
    endValue: '',
    endDate: '',
    flowAmount: '',
    flowDate: '',
    flowKind: 'contribution',
    id: crypto.randomUUID(),
    overrideAfterFlow: false,
    overrideStartValue: false,
    startValue: '',
    valueAfterFlow: '',
    valueBeforeFlow: '',
  };
}

function getTwrTimelineLabels(flowKind: PeriodPerformanceFlowKind) {
  return [
    'Début',
    'Évolution du marché',
    'Valeur avant flux',
    flowKind === 'contribution' ? 'Versement' : 'Retrait',
    'Valeur après flux',
    'Fin suivante',
  ];
}

function getTwrStartDateDescription(index: number) {
  return index > 0
    ? 'Reprise de la date finale de l’étape précédente.'
    : undefined;
}

function getTwrStartValueDescription(
  index: number,
  overrideStartValue: boolean,
) {
  return index > 0 && !overrideStartValue
    ? 'Reprise de la valeur finale de l’étape précédente.'
    : undefined;
}

function getTwrStartOverrideLabel(overrideStartValue: boolean) {
  return overrideStartValue
    ? 'Reprendre la valeur précédente'
    : 'Ajuster la valeur de début';
}

function getTwrAfterFlowOverrideLabel(overrideAfterFlow: boolean) {
  return overrideAfterFlow
    ? 'Utiliser la valeur calculée'
    : 'Ajuster la valeur après le flux';
}

function isCalendarYear(startDate: Date, endDate: Date) {
  return (
    startDate.getUTCMonth() === 0 &&
    startDate.getUTCDate() === 1 &&
    endDate.getUTCMonth() === 11 &&
    endDate.getUTCDate() === 31 &&
    startDate.getUTCFullYear() === endDate.getUTCFullYear()
  );
}

function sumPeriodFlows(
  flows: readonly PublicPeriodFlow[],
  kind: PublicPeriodFlowKind,
) {
  return flows.reduce(
    (total, flow) => total + (flow.kind === kind ? flow.amount : 0),
    0,
  );
}

function getModifiedDietzDetailRows(
  input: NonNullable<ReturnType<typeof parsePeriodInput>>,
) {
  const periodDays = Math.max(
    1,
    Math.round(
      (input.endDate.getTime() - input.startDate.getTime()) / 86_400_000,
    ),
  );

  return input.flows
    .toSorted((left, right) => left.date.getTime() - right.date.getTime())
    .map((flow) => {
      const remainingDays = Math.max(
        0,
        Math.round(
          (input.endDate.getTime() - flow.date.getTime()) / 86_400_000,
        ),
      );
      const weight = remainingDays / periodDays;
      const signedAmount = flow.kind === 'deposit' ? flow.amount : -flow.amount;

      return {
        amount: flow.amount,
        date: flow.date,
        denominatorContribution: signedAmount * weight,
        kind: flow.kind,
        remainingDays,
        weight,
      };
    });
}

function formatDecimalPercent(value: number) {
  return PERCENT_FORMATTER.format(value);
}

function getXirrNaturalLabel(kind: PublicXirrFlowKind) {
  if (kind === 'investment') {
    return 'Argent versé dans le portefeuille';
  }

  if (kind === 'withdrawal') {
    return 'Argent récupéré';
  }

  if (kind === 'income') {
    return 'Revenu perçu';
  }

  return 'Valeur du portefeuille à la date finale';
}

function getXirrInterpretedConvention(kind: PublicXirrFlowKind) {
  const naturalLabel = getXirrNaturalLabel(kind);

  return kind === 'investment'
    ? `${naturalLabel} : flux négatif`
    : `${naturalLabel} : flux positif`;
}

function buildPeriodCsvRows(
  input: ReturnType<typeof parsePeriodInput>,
): string[][] {
  if (!input) {
    return [['type', 'date', 'montant']];
  }

  return [
    ['type', 'date', 'montant'],
    ['valeur_initiale', toIsoDate(input.startDate), String(input.startValue)],
    ...input.flows.map((flow) => [
      flow.kind === 'deposit' ? 'versement' : 'retrait',
      toIsoDate(flow.date),
      String(flow.amount),
    ]),
    ['valeur_finale', toIsoDate(input.endDate), String(input.endValue)],
  ];
}

function buildXirrCsvRows(flows: readonly PublicXirrFlow[] | null): string[][] {
  return [
    ['type', 'date', 'montant', 'convention_tri'],
    ...(flows ?? []).map((flow) => [
      flow.kind,
      toIsoDate(flow.date),
      String(flow.amount),
      flow.kind === 'investment' ? 'negatif' : 'positif',
    ]),
  ];
}

function buildTwrCsvRows(
  input: ReturnType<typeof parseTwrInput>,
  result: ReturnType<typeof calculatePublicTwr> | null,
): string[][] {
  return [
    ['type', 'rang', 'valeur'],
    ['valeur_initiale', '0', input ? String(input.initialValue) : ''],
    ...((input?.steps ?? []).flatMap((step, index) => [
      ['valeur_debut', String(index + 1), String(step.startValue)],
      ['valeur_avant_flux', String(index + 1), String(step.valueBeforeFlow)],
      ['flux', String(index + 1), String(step.flowAmount)],
      [
        'valeur_apres_flux',
        String(index + 1),
        String(step.valueAfterFlow ?? ''),
      ],
      ['valeur_fin', String(index + 1), String(step.endValue)],
    ]) satisfies string[][]),
    ...((result?.status === 'available'
      ? result.periodReturns.map((periodReturn, index) => [
          'rendement_sous_periode',
          String(index + 1),
          String(periodReturn),
        ])
      : []) satisfies string[][]),
  ];
}

function buildPeriodShareSummary(
  focus: 'global' | 'modified-dietz',
  input: ReturnType<typeof parsePeriodInput>,
) {
  if (!input) {
    return 'Simulation Patriviz : scénario incomplet.';
  }

  const result = calculatePublicModifiedDietz(input);
  const deposits = sumPeriodFlows(input.flows, 'deposit');
  const withdrawals = sumPeriodFlows(input.flows, 'withdrawal');
  const label =
    focus === 'modified-dietz' ? 'Performance Modified Dietz' : 'Performance';

  return result.status === 'complete'
    ? `${label} : ${PERCENT_FORMATTER.format(result.performanceRate)} sur la période du ${DATE_FORMATTER.format(input.startDate)} au ${DATE_FORMATTER.format(input.endDate)}, avec ${MONEY_FORMATTER.format(deposits)} de versements et ${MONEY_FORMATTER.format(withdrawals)} de retraits.`
    : `${label} non calculable sur la période du ${DATE_FORMATTER.format(input.startDate)} au ${DATE_FORMATTER.format(input.endDate)}.`;
}

function buildXirrShareSummary(
  result: ReturnType<typeof calculatePublicXirrFromPeriodForm> | null,
) {
  if (result?.status !== 'available') {
    return 'TRI/XIRR Patriviz non calculable ou potentiellement ambigu avec ces flux.';
  }

  return `Rendement personnel annualisé TRI/XIRR : ${PERCENT_FORMATTER.format(result.value)} sur une durée mesurée de ${result.periodDays} jours.`;
}

function buildTwrShareSummary(
  result: ReturnType<typeof calculatePublicTwr> | null,
) {
  if (result?.status !== 'available') {
    return 'TWR Patriviz non calculable sans les valorisations nécessaires.';
  }

  return `Performance TWR hors effet des flux : ${PERCENT_FORMATTER.format(result.value)} par chaînage des sous-périodes valorisées.`;
}

function toCsv(rows: readonly string[][]) {
  return rows
    .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
    .join('\n');
}

function downloadTextFile(fileName: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

function buildPrintableHtml(methodLabel: string, summary: string) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${methodLabel}</title><style>body{font-family:Arial,sans-serif;margin:32px;color:#111}h1{font-size:24px}p{line-height:1.5}.notice{margin-top:32px;font-size:12px;color:#555}</style></head><body><h1>${methodLabel}</h1><p>Date de génération : ${new Date().toLocaleDateString('fr-FR')}</p><p>${summary}</p><p class="notice">Ce document est une simulation informative et ne constitue pas un relevé officiel, un conseil en investissement ou un calcul fiscal.</p></body></html>`;
}

function encodeScenario(scenario: CalculatorScenario) {
  const json = JSON.stringify(scenario);

  if (json.length > MAX_PREFILLED_SCENARIO_LENGTH) {
    return null;
  }

  return window.btoa(encodeURIComponent(json));
}

function readScenarioFromUrl(mode: CalculatorMode): CalculatorScenario | null {
  if (typeof window === 'undefined') {
    return null;
  }

  const rawScenario = new URLSearchParams(window.location.search).get(
    SCENARIO_PARAM,
  );

  if (!rawScenario || rawScenario.length > MAX_PREFILLED_SCENARIO_LENGTH) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      decodeURIComponent(window.atob(rawScenario)),
    ) as CalculatorScenario | null;

    return parsed?.mode === mode ? sanitizeScenario(parsed) : null;
  } catch {
    return null;
  }
}

function sanitizeScenario(scenario: CalculatorScenario): CalculatorScenario {
  return {
    endDate:
      typeof scenario.endDate === 'string' ? scenario.endDate : undefined,
    endValue:
      typeof scenario.endValue === 'string' ? scenario.endValue : undefined,
    flows: Array.isArray(scenario.flows)
      ? scenario.flows.filter(isPeriodFlowRow).slice(0, 20)
      : undefined,
    initialDate:
      typeof scenario.initialDate === 'string'
        ? scenario.initialDate
        : undefined,
    initialValue:
      typeof scenario.initialValue === 'string'
        ? scenario.initialValue
        : undefined,
    mode: scenario.mode,
    startDate:
      typeof scenario.startDate === 'string' ? scenario.startDate : undefined,
    startValue:
      typeof scenario.startValue === 'string' ? scenario.startValue : undefined,
    steps: Array.isArray(scenario.steps)
      ? scenario.steps.filter(isTwrStepRow).slice(0, 10)
      : undefined,
    xirrFlows: Array.isArray(scenario.xirrFlows)
      ? scenario.xirrFlows.filter(isXirrFlowRow).slice(0, 30)
      : undefined,
  };
}

function readLocalScenarios(): {
  id: string;
  methodLabel: string;
  name: string;
  scenario: CalculatorScenario;
  updatedAt: string;
}[] {
  try {
    const rawScenarios = window.localStorage.getItem(
      LOCAL_SCENARIO_STORAGE_KEY,
    );
    const parsed = rawScenarios ? JSON.parse(rawScenarios) : [];

    return Array.isArray(parsed) ? parsed.slice(0, MAX_LOCAL_SCENARIOS) : [];
  } catch {
    return [];
  }
}

function writeLocalScenarios(scenarios: ReturnType<typeof readLocalScenarios>) {
  window.localStorage.setItem(
    LOCAL_SCENARIO_STORAGE_KEY,
    JSON.stringify(scenarios.slice(0, MAX_LOCAL_SCENARIOS)),
  );
}

function isPeriodFlowRow(value: unknown): value is PeriodFlowRow {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const row = value as Partial<PeriodFlowRow>;

  return (
    typeof row.id === 'string' &&
    typeof row.date === 'string' &&
    typeof row.amount === 'string' &&
    (row.kind === 'deposit' || row.kind === 'withdrawal')
  );
}

function isXirrFlowRow(value: unknown): value is XirrFlowRow {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const row = value as Partial<XirrFlowRow>;

  return (
    typeof row.id === 'string' &&
    typeof row.date === 'string' &&
    typeof row.amount === 'string' &&
    (row.kind === 'investment' ||
      row.kind === 'withdrawal' ||
      row.kind === 'income' ||
      row.kind === 'final_value')
  );
}

function isTwrStepRow(value: unknown): value is TwrStepRow {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const row = value as Partial<TwrStepRow>;

  return (
    hasTwrStepStringFields(row) &&
    typeof row.overrideAfterFlow === 'boolean' &&
    typeof row.overrideStartValue === 'boolean' &&
    isTwrFlowKind(row.flowKind)
  );
}

function hasTwrStepStringFields(row: Partial<TwrStepRow>) {
  return [
    row.id,
    row.startValue,
    row.valueBeforeFlow,
    row.flowAmount,
    row.endValue,
    row.flowDate,
    row.endDate,
    row.valueAfterFlow,
  ].every((value) => typeof value === 'string');
}

function isTwrFlowKind(
  value: PeriodPerformanceFlowKind | undefined,
): value is PeriodPerformanceFlowKind {
  return value === 'contribution' || value === 'withdrawal';
}

function toIsoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function getTodayFileDate() {
  return new Date().toISOString().slice(0, 10);
}

function getUnavailableLabel(status: string) {
  if (status === 'insufficient_performance_data') {
    return 'Données insuffisantes pour calculer la performance.';
  }

  if (status === 'no_sign_change') {
    return 'Le TRI nécessite au moins un montant investi et un montant récupéré.';
  }

  if (status === 'not_convergent') {
    return 'Le solveur ne converge pas pour ces flux.';
  }

  if (status === 'invalid_start_value') {
    return 'Une valeur de début doit être strictement positive.';
  }

  if (status === 'invalid_flow_value') {
    return 'Une valeur autour du flux est incohérente.';
  }

  if (status === 'invalid_period_factor') {
    return 'Une sous-période produit un rendement incohérent.';
  }

  return 'Non calculable avec ces données.';
}
