'use client';

/**
 * @fileoverview Interactive public performance calculator forms.
 */

import { Plus, RotateCcw, Trash2 } from 'lucide-react';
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
  flowAmount: string;
  flowKind: PeriodPerformanceFlowKind;
  id: string;
  overrideAfterFlow: boolean;
  startValue: string;
  valueAfterFlow: string;
  valueBeforeFlow: string;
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
  { amount: '6100', date: '2027-01-01', id: 'xirr-3', kind: 'income' },
] satisfies XirrFlowRow[];

const TWR_EXAMPLE = {
  initialValue: '1000',
  steps: [
    {
      endValue: '1800',
      flowAmount: '500',
      flowKind: 'contribution',
      id: 'twr-1',
      overrideAfterFlow: false,
      startValue: '1000',
      valueAfterFlow: '',
      valueBeforeFlow: '1100',
    },
    {
      endValue: '1912.50',
      flowAmount: '300',
      flowKind: 'withdrawal',
      id: 'twr-2',
      overrideAfterFlow: false,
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
  const [startDate, setStartDate] = useState(example.startDate);
  const [endDate, setEndDate] = useState(example.endDate);
  const [startValue, setStartValue] = useState(example.startValue);
  const [endValue, setEndValue] = useState(example.endValue);
  const [flows, setFlows] = useState<PeriodFlowRow[]>(example.flows);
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
    setShowTwr(false);
  }

  return (
    <div className="grid gap-6">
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

  return (
    <>
      <section aria-label="Résultats" className="grid gap-4 lg:grid-cols-3">
        <ModifiedDietzResultCard
          isAnnualPeriod={isAnnualPeriod}
          result={modifiedDietzResult}
          startDate={parsedInput?.startDate ?? null}
          endDate={parsedInput?.endDate ?? null}
        />
        {focus === 'global' ? <XirrResultCard result={xirrResult} /> : null}
        {focus === 'global' ? (
          <TwrUnavailableCard onShowTwr={onShowTwr} />
        ) : null}
      </section>
      {focus === 'global' ? (
        <p className="text-sm leading-6 text-muted-foreground">
          Ces indicateurs répondent à des questions différentes et ne doivent
          pas être additionnés ni comparés comme des résultats équivalents.
        </p>
      ) : null}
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
        Ajouter les valorisations pour calculer le TWR
      </Button>
    </Card>
  );
}

function XirrCashFlowForm() {
  const [flows, setFlows] = useState<XirrFlowRow[]>(TRI_EXAMPLE);
  const parsedFlows = useMemo(() => parseXirrFlows(flows), [flows]);
  const result = parsedFlows
    ? calculatePublicXirrFromSpecializedForm(parsedFlows)
    : null;

  return (
    <div className="grid gap-6">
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
      <XirrResultCard result={result} />
      <InterpretedFlowsTable flows={parsedFlows ?? []} />
    </div>
  );
}

function TwrSubperiodForm({ initiallyOpen }: { initiallyOpen: boolean }) {
  const [initialValue, setInitialValue] = useState(TWR_EXAMPLE.initialValue);
  const [steps, setSteps] = useState<TwrStepRow[]>(TWR_EXAMPLE.steps);
  const parsedInput = useMemo(
    () => parseTwrInput(initialValue, steps),
    [initialValue, steps],
  );
  const result = parsedInput ? calculatePublicTwr(parsedInput) : null;

  if (!initiallyOpen) {
    return null;
  }

  return (
    <div className="grid gap-6">
      <CalculatorFormShell
        description="Chaque bloc décrit une étape chronologique autour d’un versement ou retrait. Les valeurs avant et après flux évitent de confondre apport et performance de marché."
        title="Valorisations nécessaires au TWR"
      >
        <TextField
          label="Valeur au début de la période"
          value={initialValue}
          onChange={setInitialValue}
        />
        <div className="mt-6 grid gap-4">
          {steps.map((step, index) => (
            <TwrStepFields
              index={index}
              key={step.id}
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
              setInitialValue(TWR_EXAMPLE.initialValue);
              setSteps(TWR_EXAMPLE.steps);
            }}
          >
            <RotateCcw aria-hidden="true" /> Utiliser un exemple
          </Button>
        </div>
      </CalculatorFormShell>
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
      </Card>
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
        {isAnnualPeriod ? 'Performance annuelle' : 'Performance sur la période'}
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
          { label: 'Investissement', value: 'investment' },
          { label: 'Retrait, revenu ou valeur finale', value: 'income' },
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
  index,
  onChange,
  onRemove,
  step,
}: {
  index: number;
  onChange: (step: TwrStepRow) => void;
  onRemove: () => void;
  step: TwrStepRow;
}) {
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
        La valeur juste après flux est calculée automatiquement. Activez le mode
        avancé seulement pour refléter des frais, arrondis ou mouvements
        simultanés.
      </p>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <TextField
          label="Valeur au début de cette étape"
          value={step.startValue}
          onChange={(startValue) => onChange({ ...step, startValue })}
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
        </div>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            checked={step.overrideAfterFlow}
            onChange={(event) =>
              onChange({ ...step, overrideAfterFlow: event.target.checked })
            }
          />
          Modifier la valeur après flux en mode avancé
        </label>
        {step.overrideAfterFlow ? (
          <TextField
            label="Valeur après flux personnalisée"
            value={step.valueAfterFlow}
            onChange={(valueAfterFlow) => onChange({ ...step, valueAfterFlow })}
          />
        ) : null}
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

function TextField({
  label,
  onChange,
  type = 'text',
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  type?: 'date' | 'text';
  value: string;
}) {
  return (
    <label className="grid gap-1.5 text-sm font-medium text-foreground dark:text-white">
      {label}
      <Input
        inputMode={type === 'text' ? 'decimal' : undefined}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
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
                  {flow.kind === 'investment'
                    ? 'Flux négatif : argent investi'
                    : 'Flux positif : argent récupéré'}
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

function parseXirrFlows(flows: readonly XirrFlowRow[]) {
  const parsedFlows = flows.flatMap((flow): PublicXirrFlow[] => {
    const date = parsePublicDate(flow.date);
    const amount = parsePublicAmount(flow.amount);

    return date && amount !== null ? [{ amount, date, kind: flow.kind }] : [];
  });

  return parsedFlows.length === flows.length ? parsedFlows : null;
}

function parseTwrInput(initialValue: string, steps: readonly TwrStepRow[]) {
  const parsedInitialValue = parsePublicAmount(initialValue);

  if (parsedInitialValue === null) {
    return null;
  }

  const parsedSteps = steps.flatMap((step) => {
    const startValue = parsePublicAmount(step.startValue);
    const valueBeforeFlow = parsePublicAmount(step.valueBeforeFlow);
    const flowAmount = parsePublicAmount(step.flowAmount);
    const endValue = parsePublicAmount(step.endValue);
    const valueAfterFlow = step.overrideAfterFlow
      ? parsePublicAmount(step.valueAfterFlow)
      : null;

    return startValue !== null &&
      valueBeforeFlow !== null &&
      flowAmount !== null &&
      endValue !== null &&
      (!step.overrideAfterFlow || valueAfterFlow !== null)
      ? [
          {
            endValue,
            flowAmount,
            flowKind: step.flowKind,
            startValue,
            valueAfterFlow,
            valueBeforeFlow,
          },
        ]
      : [];
  });

  return parsedSteps.length === steps.length
    ? { initialValue: parsedInitialValue, steps: parsedSteps }
    : null;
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
    flowAmount: '',
    flowKind: 'contribution',
    id: crypto.randomUUID(),
    overrideAfterFlow: false,
    startValue: '',
    valueAfterFlow: '',
    valueBeforeFlow: '',
  };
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
