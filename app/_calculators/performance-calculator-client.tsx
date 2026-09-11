'use client';

/**
 * @fileoverview Interactive public performance calculator forms.
 */

import {
  ChevronDown,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { ActionButton } from '@/components/ui/action';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { DatePickerField } from '@/components/ui/date-picker-field';
import { Input } from '@/components/ui/input';
import { CalculatorWorkspace } from './calculator-workspace';
import {
  validatePeriodInput,
  type PeriodInputErrors,
} from './period-input-validation';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { appFormControlClassName } from '@/lib/styles/form-controls';
import {
  ANALYTICS_CALCULATOR_RESULT_STATUSES,
  ANALYTICS_CALCULATOR_TYPES,
  ANALYTICS_EVENTS,
  ANALYTICS_PUBLIC_ACTIONS,
  ANALYTICS_SOURCES,
  type AnalyticsCalculatorResultStatus,
  type AnalyticsCalculatorType,
  captureAnalyticsEvent,
} from '@/lib/analytics/client';
import { APP_ROUTES } from '@/lib/constants/routes';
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

import { CalculatorScenarioActions } from './scenarios/calculator-scenario-actions';
import { decodeScenarioHash } from './scenarios/scenario-serialization';
import {
  type CalculatorScenarioInput,
  type CalculatorScenarioKind,
  type CalculatorScenarioSource,
  type PeriodScenarioInput,
  type TwrScenarioInput,
  type XirrScenarioInput,
} from './scenarios/scenario-types';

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

const CALCULATOR_SECONDARY_BUTTON_CLASS =
  'min-h-10 border-border bg-transparent px-4 py-2 text-foreground hover:bg-foreground/5 dark:bg-transparent dark:text-white dark:hover:bg-white/[0.06]';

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

const EMPTY_PERIOD_STATE = {
  endDate: '',
  endValue: '',
  flows: [{ amount: '', date: '', id: 'flow-empty-1', kind: 'deposit' }],
  startDate: '',
  startValue: '',
} satisfies {
  endDate: string;
  endValue: string;
  flows: PeriodFlowRow[];
  startDate: string;
  startValue: string;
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

const EMPTY_TRI_STATE = [
  { amount: '', date: '', id: 'xirr-empty-1', kind: 'investment' },
  { amount: '', date: '', id: 'xirr-empty-2', kind: 'final_value' },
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

const EMPTY_TWR_STATE = {
  initialDate: '',
  initialValue: '',
  steps: [createEmptyTwrStepRow('twr-empty-1')],
} satisfies {
  initialDate: string;
  initialValue: string;
  steps: TwrStepRow[];
};

const CALCULATOR_PATHNAMES = {
  [ANALYTICS_CALCULATOR_TYPES.modifiedDietz]:
    APP_ROUTES.modifiedDietzCalculator,
  [ANALYTICS_CALCULATOR_TYPES.portfolioPerformance]:
    APP_ROUTES.performancePortfolioCalculator,
  [ANALYTICS_CALCULATOR_TYPES.tri]: APP_ROUTES.xirrPortfolioCalculator,
  [ANALYTICS_CALCULATOR_TYPES.twr]: APP_ROUTES.twrCalculator,
} as const satisfies Record<AnalyticsCalculatorType, string>;

function captureCalculatorAction(
  calculatorType: AnalyticsCalculatorType,
  action: (typeof ANALYTICS_PUBLIC_ACTIONS)[keyof typeof ANALYTICS_PUBLIC_ACTIONS],
) {
  captureAnalyticsEvent(ANALYTICS_EVENTS.publicActionClicked, {
    action,
    calculator_type: calculatorType,
    pathname: CALCULATOR_PATHNAMES[calculatorType],
    source: ANALYTICS_SOURCES.public,
  });
}

function toAnalyticsResultStatus(
  status: string | undefined,
): AnalyticsCalculatorResultStatus | null {
  if (!status) {
    return null;
  }

  if (isAnalyticsResultStatus(status)) {
    return status;
  }

  return ANALYTICS_CALCULATOR_RESULT_STATUSES.unavailable;
}

function isAnalyticsResultStatus(
  status: string,
): status is AnalyticsCalculatorResultStatus {
  return Object.values(ANALYTICS_CALCULATOR_RESULT_STATUSES).includes(
    status as AnalyticsCalculatorResultStatus,
  );
}

function useCalculatorUsageAnalytics(
  calculatorType: AnalyticsCalculatorType,
  resultStatus: AnalyticsCalculatorResultStatus | null,
) {
  const capturedKeysRef = useRef(new Set<string>());

  useEffect(() => {
    if (!resultStatus) {
      return;
    }

    const key = `${calculatorType}:${resultStatus}`;

    if (capturedKeysRef.current.has(key)) {
      return;
    }

    capturedKeysRef.current.add(key);

    captureAnalyticsEvent(ANALYTICS_EVENTS.publicCalculatorUsed, {
      calculator_type: calculatorType,
      pathname: CALCULATOR_PATHNAMES[calculatorType],
      result_status: resultStatus,
      source: ANALYTICS_SOURCES.public,
    });
  }, [calculatorType, resultStatus]);
}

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
  const calculatorType =
    focus === 'modified-dietz'
      ? ANALYTICS_CALCULATOR_TYPES.modifiedDietz
      : ANALYTICS_CALCULATOR_TYPES.portfolioPerformance;
  const example = getPeriodExample(focus);
  const [initialState] = useState(() => getInitialPeriodState(focus));
  const [startDate, setStartDate] = useState(initialState.startDate);
  const [endDate, setEndDate] = useState(initialState.endDate);
  const [startValue, setStartValue] = useState(initialState.startValue);
  const [endValue, setEndValue] = useState(initialState.endValue);
  const [flows, setFlows] = useState<PeriodFlowRow[]>(initialState.flows);
  const [scenarioSource, setScenarioSource] =
    useState<CalculatorScenarioSource>(initialState.source);
  const [showTwr, setShowTwr] = useState(false);
  const [appliedScenarioLabel, setAppliedScenarioLabel] = useState<
    string | null
  >(null);
  const calculatorStartRef = useRef<HTMLDivElement | null>(null);
  const twrSectionRef = useRef<HTMLDivElement | null>(null);
  const [dateInputRevision, setDateInputRevision] = useState(0);
  const [invalidDateDrafts, setInvalidDateDrafts] = useState<
    Record<string, boolean>
  >({});
  const validation = useMemo(
    () =>
      validatePeriodInput({ endDate, endValue, flows, startDate, startValue }),
    [endDate, endValue, flows, startDate, startValue],
  );
  const hasInvalidDateDraft = Object.values(invalidDateDrafts).some(Boolean);
  const parsedInput = hasInvalidDateDraft ? null : validation.parsedInput;

  function handleDateDraftValidityChange(key: string, valid: boolean) {
    setInvalidDateDrafts((current) =>
      current[key] === !valid ? current : { ...current, [key]: !valid },
    );
  }

  const scenarioInput = useMemo(
    () => ({ endDate, endValue, flows, startDate, startValue }),
    [endDate, endValue, flows, startDate, startValue],
  );
  const modifiedDietzResult = parsedInput
    ? calculatePublicModifiedDietz(parsedInput)
    : null;
  useCalculatorUsageAnalytics(
    calculatorType,
    toAnalyticsResultStatus(modifiedDietzResult?.status),
  );

  function resetForm() {
    setDateInputRevision((revision) => revision + 1);
    setInvalidDateDrafts({});
    setStartDate(EMPTY_PERIOD_STATE.startDate);
    setEndDate(EMPTY_PERIOD_STATE.endDate);
    setStartValue(EMPTY_PERIOD_STATE.startValue);
    setEndValue(EMPTY_PERIOD_STATE.endValue);
    setFlows(EMPTY_PERIOD_STATE.flows);
    setScenarioSource('session');
    setAppliedScenarioLabel(null);
    setShowTwr(false);
  }

  function useExample() {
    captureCalculatorAction(
      calculatorType,
      ANALYTICS_PUBLIC_ACTIONS.calculatorExampleUsed,
    );
    setDateInputRevision((revision) => revision + 1);
    setInvalidDateDrafts({});
    setStartDate(example.startDate);
    setEndDate(example.endDate);
    setStartValue(example.startValue);
    setEndValue(example.endValue);
    setFlows(example.flows);
    setScenarioSource('session');
    setAppliedScenarioLabel(null);
    setShowTwr(false);
  }

  function revealTwrValuations() {
    captureCalculatorAction(
      calculatorType,
      ANALYTICS_PUBLIC_ACTIONS.calculatorTwrRevealed,
    );
    setShowTwr(true);
    window.setTimeout(() => {
      twrSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 0);
  }

  function handleScenarioApplied(label: string) {
    setAppliedScenarioLabel(label);
    calculatorStartRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  }

  function applyScenarioInput(input: CalculatorScenarioInput) {
    if (!isPeriodScenarioInput(input)) {
      return;
    }

    setDateInputRevision((revision) => revision + 1);
    setInvalidDateDrafts({});
    setStartDate(input.startDate);
    setEndDate(input.endDate);
    setStartValue(input.startValue);
    setEndValue(input.endValue);
    setFlows(input.flows);
  }

  const formSection = (
    <div className="grid min-w-0 gap-6">
      <div ref={calculatorStartRef} className="scroll-mt-24" />
      {appliedScenarioLabel ? (
        <AppliedScenarioNotice
          label={appliedScenarioLabel}
          onDismiss={() => setAppliedScenarioLabel(null)}
        />
      ) : null}
      {scenarioSource === 'shared' ? (
        <SharedScenarioNotice onReset={resetForm} />
      ) : null}
      <PeriodFormFields
        compactHelp={focus === 'global'}
        emphasizeExample={focus === 'global'}
        dateInputRevision={dateInputRevision}
        errors={validation.errors}
        onDateDraftValidityChange={handleDateDraftValidityChange}
        endDate={endDate}
        endValue={endValue}
        flows={flows}
        startDate={startDate}
        startValue={startValue}
        onAddFlow={() => {
          captureCalculatorAction(
            calculatorType,
            ANALYTICS_PUBLIC_ACTIONS.calculatorLineAdded,
          );
          setFlows((currentFlows) => [...currentFlows, createPeriodFlowRow()]);
        }}
        onChangeEndDate={setEndDate}
        onChangeEndValue={setEndValue}
        onChangeFlow={(nextFlow) =>
          setFlows((currentFlows) =>
            currentFlows.map((currentFlow) =>
              currentFlow.id === nextFlow.id ? nextFlow : currentFlow,
            ),
          )
        }
        onChangeStartDate={setStartDate}
        onChangeStartValue={setStartValue}
        onExample={useExample}
        onRemoveFlow={(flowId) => {
          handleDateDraftValidityChange(`flow:${flowId}`, true);
          captureCalculatorAction(
            calculatorType,
            ANALYTICS_PUBLIC_ACTIONS.calculatorLineRemoved,
          );
          setFlows((currentFlows) =>
            currentFlows.filter((currentFlow) => currentFlow.id !== flowId),
          );
        }}
        onReset={resetForm}
      />
    </div>
  );

  const resultSection = (
    <PeriodPerformanceResults
      focus={focus}
      onShowTwr={revealTwrValuations}
      parsedInput={parsedInput}
      showFinancialSummary={focus !== 'global'}
      showHeader={false}
      showTwr={showTwr}
    />
  );

  const scenarioActions = (
    <CalculatorScenarioActions
      calculator={getPeriodCalculatorKind(focus)}
      currentInput={scenarioInput}
      defaultName={getPeriodScenarioDefaultName(focus, startDate, endDate)}
      getResultSummary={(input) => getPeriodScenarioResultSummary(focus, input)}
      initialSource={scenarioSource}
      inputReady={!hasInvalidDateDraft}
      onApplyInput={applyScenarioInput}
      onScenarioApplied={handleScenarioApplied}
    />
  );

  if (focus === 'global') {
    return (
      <div className="grid min-w-0 gap-8">
        <CalculatorWorkspace form={formSection} result={resultSection} />
        {showTwr ? (
          <GuidedCalculatorStep
            eyebrow="Option avancée"
            title="Valorisations TWR"
            description="Complétez ces données seulement si vous connaissez les valeurs du portefeuille autour des apports et retraits."
          >
            <div id="twr-valuations-form" ref={twrSectionRef}>
              <TwrSubperiodForm initiallyOpen />
            </div>
          </GuidedCalculatorStep>
        ) : null}
        <GlobalSecondarySections
          input={parsedInput}
          result={modifiedDietzResult}
          scenarioActions={scenarioActions}
        />
      </div>
    );
  }

  return (
    <div className="grid min-w-0 gap-6">
      <CalculatorWorkspace form={formSection} result={resultSection} />
      <div className="grid min-w-0 gap-6">
        <ModifiedDietzDetailsBlock
          input={parsedInput}
          result={modifiedDietzResult}
        />
      </div>
      <div className="grid min-w-0 gap-6">
        {showTwr ? (
          <div id="twr-valuations-form" ref={twrSectionRef}>
            <TwrSubperiodForm initiallyOpen />
          </div>
        ) : null}

        {scenarioActions}
      </div>
    </div>
  );
}

function PeriodPerformanceResults({
  focus,
  onShowTwr,
  parsedInput,
  showFinancialSummary = true,
  showHeader = true,
  showTwr,
}: {
  focus: 'global' | 'modified-dietz';
  onShowTwr: () => void;
  parsedInput: ReturnType<typeof parsePeriodInput>;
  showFinancialSummary?: boolean;
  showHeader?: boolean;
  showTwr: boolean;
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
      <PeriodResultsHeader visible={showHeader} />
      <section aria-label="Résultats" className="grid gap-4">
        <ModifiedDietzResultCard
          isAnnualPeriod={isAnnualPeriod}
          result={modifiedDietzResult}
          startDate={parsedInput?.startDate ?? null}
          endDate={parsedInput?.endDate ?? null}
        />
        <GlobalResultCards
          isGlobal={isGlobal}
          onShowTwr={onShowTwr}
          showTwr={showTwr}
          xirrResult={xirrResult}
        />
      </section>
      <GlobalIndicatorNotice isGlobal={isGlobal} />
      {showFinancialSummary ? (
        <GlobalFinancialSummaryBlock input={parsedInput} isGlobal={isGlobal} />
      ) : null}
    </>
  );
}

function PeriodResultsHeader({ visible }: { visible: boolean }) {
  if (!visible) {
    return null;
  }

  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-[0.14em] text-accent">
        Résultats
      </p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground dark:text-white">
        Ce que disent vos données
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
        La performance sur la période répond à la question principale. Le
        TRI/XIRR et le TWR apportent un autre angle, avec leurs propres
        conditions.
      </p>
    </div>
  );
}

function PeriodFormFields({
  compactHelp = false,
  emphasizeExample = false,
  dateInputRevision,
  errors,
  onDateDraftValidityChange,
  endDate,
  endValue,
  flows,
  onAddFlow,
  onChangeEndDate,
  onChangeEndValue,
  onChangeFlow,
  onChangeStartDate,
  onChangeStartValue,
  onExample,
  onRemoveFlow,
  onReset,
  startDate,
  startValue,
}: {
  compactHelp?: boolean;
  emphasizeExample?: boolean;
  dateInputRevision: number;
  errors: PeriodInputErrors;
  onDateDraftValidityChange: (key: string, valid: boolean) => void;
  endDate: string;
  endValue: string;
  flows: PeriodFlowRow[];
  onAddFlow: () => void;
  onChangeEndDate: (value: string) => void;
  onChangeEndValue: (value: string) => void;
  onChangeFlow: (flow: PeriodFlowRow) => void;
  onChangeStartDate: (value: string) => void;
  onChangeStartValue: (value: string) => void;
  onExample: () => void;
  onRemoveFlow: (flowId: string) => void;
  onReset: () => void;
  startDate: string;
  startValue: string;
}) {
  return (
    <CalculatorFormShell
      description="Indiquez la valeur du portefeuille au début et à la fin, puis les apports et retraits intervenus entre les deux dates. Les montants restent dans votre navigateur."
      title="Données de la période"
    >
      <FormActions
        emphasizeExample={emphasizeExample}
        onExample={onExample}
        onReset={onReset}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <DatePickerField
          key={`start-${dateInputRevision}`}
          error={errors.startDate}
          onDraftValidityChange={(valid) =>
            onDateDraftValidityChange('startDate', valid)
          }
          label="Date de début"
          reserveDescriptionSpace
          value={startDate}
          onChange={onChangeStartDate}
        />
        <TextField
          error={errors.startValue}
          label="Valeur initiale"
          reserveDescriptionSpace
          description={
            compactHelp
              ? undefined
              : 'Valeur totale du portefeuille à la date de début, avant de prendre en compte les mouvements listés ci-dessous.'
          }
          value={startValue}
          onChange={onChangeStartValue}
        />
        <DatePickerField
          key={`end-${dateInputRevision}`}
          error={errors.endDate}
          onDraftValidityChange={(valid) =>
            onDateDraftValidityChange('endDate', valid)
          }
          label="Date de fin"
          reserveDescriptionSpace
          value={endDate}
          onChange={onChangeEndDate}
        />
        <TextField
          error={errors.endValue}
          label="Valeur finale"
          reserveDescriptionSpace
          description={
            compactHelp
              ? undefined
              : 'Valeur totale du portefeuille à la date de fin, après les mouvements listés ci-dessous.'
          }
          value={endValue}
          onChange={onChangeEndValue}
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
            className={CALCULATOR_SECONDARY_BUTTON_CLASS}
            onClick={onAddFlow}
          >
            <Plus aria-hidden="true" /> Ajouter une ligne
          </Button>
        </div>
        {flows.map((flow) => (
          <PeriodFlowFields
            key={`${dateInputRevision}-${flow.id}`}
            flow={flow}
            errors={errors.flows[flow.id]}
            onDraftValidityChange={(valid) =>
              onDateDraftValidityChange(`flow:${flow.id}`, valid)
            }
            onChange={onChangeFlow}
            onRemove={() => onRemoveFlow(flow.id)}
          />
        ))}
      </div>
    </CalculatorFormShell>
  );
}

function GuidedCalculatorStep({
  children,
  description,
  eyebrow,
  title,
}: {
  children: ReactNode;
  description: string;
  eyebrow: string;
  title: string;
}) {
  return (
    <section className="grid gap-4">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-accent">
          {eyebrow}
        </p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground dark:text-white">
          {title}
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-foreground/70 dark:text-zinc-300">
          {description}
        </p>
      </div>
      {children}
    </section>
  );
}

function GlobalSecondarySections({
  input,
  result,
  scenarioActions,
}: {
  input: ReturnType<typeof parsePeriodInput>;
  result: ReturnType<typeof calculatePublicModifiedDietz> | null;
  scenarioActions: ReactNode;
}) {
  return (
    <section className="grid gap-4">
      <div>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground dark:text-white">
          Scénarios et partage
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-foreground/70 dark:text-zinc-300">
          Retrouvez les détails utiles, puis enregistrez ce calcul ou partagez
          un lien prérempli si besoin.
        </p>
      </div>
      <Accordion className="gap-3">
        {input ? (
          <AccordionItem
            className="rounded-xl border border-border bg-card px-5"
            value="summary"
          >
            <AccordionTrigger className="py-4 hover:no-underline">
              <span className="flex flex-col gap-1">
                <span>Synthèse financière</span>
                <span className="text-xs font-normal text-muted-foreground">
                  Valeurs initiale/finale, apports, retraits et variation brute.
                </span>
              </span>
            </AccordionTrigger>
            <AccordionContent className="pb-5">
              <GlobalFinancialSummary input={input} />
            </AccordionContent>
          </AccordionItem>
        ) : null}
        {input && result?.status === 'complete' ? (
          <AccordionItem
            className="rounded-xl border border-border bg-card px-5"
            value="details"
          >
            <AccordionTrigger className="py-4 hover:no-underline">
              <span className="flex flex-col gap-1">
                <span>Chronologie et détail du calcul</span>
                <span className="text-xs font-normal text-muted-foreground">
                  Poids temporels, gain hors flux et dénominateur pondéré.
                </span>
              </span>
            </AccordionTrigger>
            <AccordionContent className="grid gap-4 pb-5">
              <ModifiedDietzTimeline input={input} />
              <ModifiedDietzCalculationDetails input={input} result={result} />
            </AccordionContent>
          </AccordionItem>
        ) : null}
        <AccordionItem
          className="rounded-xl border border-border bg-card px-5"
          value="scenarios"
        >
          <AccordionTrigger className="py-4 hover:no-underline">
            <span className="flex flex-col gap-1">
              <span>Enregistrer ou partager</span>
              <span className="text-xs font-normal text-muted-foreground">
                Scénarios locaux, hypothèses de comparaison et liens préremplis.
              </span>
            </span>
          </AccordionTrigger>
          <AccordionContent className="pb-5">
            {scenarioActions}
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </section>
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
  showTwr,
  xirrResult,
}: {
  isGlobal: boolean;
  onShowTwr: () => void;
  showTwr: boolean;
  xirrResult: ReturnType<typeof calculatePublicXirrFromPeriodForm> | null;
}) {
  return isGlobal ? (
    <>
      <XirrResultCard result={xirrResult} />
      <TwrUnavailableCard onShowTwr={onShowTwr} showTwr={showTwr} />
    </>
  ) : null;
}

function GlobalIndicatorNotice({ isGlobal }: { isGlobal: boolean }) {
  return isGlobal ? (
    <p className="rounded-xl border border-border bg-card/60 px-4 py-3 text-sm leading-6 text-muted-foreground">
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

function TwrUnavailableCard({
  onShowTwr,
  showTwr,
}: {
  onShowTwr: () => void;
  showTwr: boolean;
}) {
  return (
    <Card className="min-w-0 border-dashed border-border bg-card px-5 py-5">
      <CardTitle size="lg">Performance hors effet des flux</CardTitle>
      <p className="mt-2 text-sm font-medium text-accent">
        TWR calculable avec les valorisations nécessaires
      </p>
      <CardDescription className="mt-3">
        Option avancée si vous connaissez les valorisations autour des apports
        et retraits.
      </CardDescription>
      <Button
        type="button"
        variant="secondary"
        aria-controls="twr-valuations-form"
        aria-expanded={showTwr}
        className={`${CALCULATOR_SECONDARY_BUTTON_CLASS} mt-5 w-full justify-center whitespace-normal text-center sm:w-auto`}
        onClick={onShowTwr}
      >
        <Plus aria-hidden="true" />
        Ajouter les valorisations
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
    <Card className="min-w-0 px-5 py-5">
      <CardTitle size="lg">Synthèse financière</CardTitle>
      <CardDescription className="mt-3">
        Ce résumé distingue les montants investis ou retirés de la variation
        totale observée entre les deux dates.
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
    <div className="min-w-0 rounded-xl border border-border bg-muted/40 px-4 py-3 dark:bg-muted/20">
      <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words font-mono text-[clamp(0.95rem,1.5vw,1.125rem)] font-semibold text-foreground dark:text-white">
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
            className="grid gap-2 rounded-lg border border-border bg-muted/40 dark:bg-muted/20 px-3 py-3 text-sm sm:grid-cols-[1fr_auto]"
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
      <table className="fixed left-[-10000px] top-auto size-px overflow-hidden">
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
    <Accordion>
      <AccordionItem
        className="rounded-xl border border-border bg-card px-5"
        value="calculation-details"
      >
        <AccordionTrigger className="py-4 hover:no-underline">
          <span className="flex flex-col gap-1">
            <span>Voir le détail du calcul</span>
            <span className="text-xs font-normal text-muted-foreground">
              Gain hors flux, poids temporels et dénominateur pondéré.
            </span>
          </span>
        </AccordionTrigger>
        <AccordionContent className="pb-5">
          <div className="overflow-x-auto">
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
                    <td className="py-2 pr-4">
                      {DATE_FORMATTER.format(row.date)}
                    </td>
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
            <div className="rounded-xl border border-border bg-muted/40 dark:bg-muted/20 px-4 py-3">
              <dt className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
                Résultat final
              </dt>
              <dd className="mt-1 font-mono text-lg font-semibold text-foreground dark:text-white">
                {PERCENT_FORMATTER.format(result.performanceRate)}
              </dd>
            </div>
          </dl>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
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
    <figure className="mt-6 rounded-xl border border-border bg-muted/40 dark:bg-muted/20 px-4 py-4">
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
      <table className="fixed left-[-10000px] top-auto size-px overflow-hidden">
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
  const calculatorType = ANALYTICS_CALCULATOR_TYPES.tri;
  const [initialState] = useState(getInitialXirrState);
  const [flows, setFlows] = useState<XirrFlowRow[]>(initialState.flows);
  const [scenarioSource, setScenarioSource] =
    useState<CalculatorScenarioSource>(initialState.source);
  const scenarioInput = useMemo(() => ({ flows }), [flows]);
  const parsedFlows = useMemo(() => parseXirrFlows(flows), [flows]);
  const hasFinalValue =
    parsedFlows?.some((flow) => flow.kind === 'final_value') ?? false;
  const result =
    parsedFlows && hasFinalValue
      ? calculatePublicXirrFromSpecializedForm(parsedFlows)
      : null;
  useCalculatorUsageAnalytics(
    calculatorType,
    toAnalyticsResultStatus(result?.status),
  );

  return (
    <div className="grid min-w-0 gap-6">
      <CalculatorWorkspace
        form={
          <div className="grid min-w-0 gap-6">
            {scenarioSource === 'shared' ? (
              <SharedScenarioNotice
                onReset={() => {
                  setFlows(EMPTY_TRI_STATE);
                  setScenarioSource('session');
                }}
              />
            ) : null}
            <CalculatorFormShell
              description="Listez l’argent investi, les retraits ou revenus reçus, puis la valeur finale du portefeuille. Le calculateur applique ensuite la convention TRI."
              title="Flux datés de l’investisseur"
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
                    onRemove={() => {
                      captureCalculatorAction(
                        calculatorType,
                        ANALYTICS_PUBLIC_ACTIONS.calculatorLineRemoved,
                      );
                      setFlows((currentFlows) =>
                        currentFlows.filter(
                          (currentFlow) => currentFlow.id !== flow.id,
                        ),
                      );
                    }}
                  />
                ))}
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant="secondary"
                  className={CALCULATOR_SECONDARY_BUTTON_CLASS}
                  onClick={() => {
                    captureCalculatorAction(
                      calculatorType,
                      ANALYTICS_PUBLIC_ACTIONS.calculatorLineAdded,
                    );
                    setFlows((currentFlows) => [
                      ...currentFlows,
                      createXirrFlowRow(),
                    ]);
                  }}
                >
                  <Plus aria-hidden="true" /> Ajouter un flux
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className={CALCULATOR_SECONDARY_BUTTON_CLASS}
                  onClick={() => {
                    captureCalculatorAction(
                      calculatorType,
                      ANALYTICS_PUBLIC_ACTIONS.calculatorExampleUsed,
                    );
                    setFlows(TRI_EXAMPLE);
                  }}
                >
                  <RotateCcw aria-hidden="true" /> Utiliser un exemple
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className={CALCULATOR_SECONDARY_BUTTON_CLASS}
                  onClick={() => setFlows(EMPTY_TRI_STATE)}
                >
                  <RotateCcw aria-hidden="true" /> Réinitialiser
                </Button>
              </div>
            </CalculatorFormShell>
          </div>
        }
        result={
          <section aria-label="Résultat TRI" className="grid min-w-0 gap-4">
            {!hasFinalValue ? (
              <Card className="px-5 py-5">
                <CardTitle size="lg">Valeur finale requise</CardTitle>
                <CardDescription className="mt-3">
                  Ajoutez une ligne “Valeur finale du portefeuille” pour fermer
                  la période mesurée. Un retrait ou un revenu ne remplace pas
                  cette valeur finale.
                </CardDescription>
              </Card>
            ) : null}
            <XirrResultCard result={result} />
          </section>
        }
      />
      <div className="grid min-w-0 gap-6">
        {parsedFlows ? (
          <>
            <XirrFinancialSummary flows={parsedFlows} result={result} />
            <div className="grid min-w-0 gap-6 lg:grid-cols-2">
              <XirrFlowTimeline flows={parsedFlows} />
              <InterpretedFlowsTable flows={parsedFlows ?? []} />
            </div>
          </>
        ) : null}
      </div>
      <div className="grid min-w-0 gap-6">
        <CalculatorScenarioActions
          calculator="xirr"
          currentInput={scenarioInput}
          defaultName="TRI du portefeuille"
          getResultSummary={getXirrScenarioResultSummary}
          initialSource={scenarioSource}
          onApplyInput={(input) => {
            if (isXirrScenarioInput(input)) {
              setFlows(input.flows);
            }
          }}
        />
      </div>
    </div>
  );
}

function TwrSubperiodForm({ initiallyOpen }: { initiallyOpen: boolean }) {
  const calculatorType = ANALYTICS_CALCULATOR_TYPES.twr;
  const [initialState] = useState(getInitialTwrState);
  const [initialDate, setInitialDate] = useState(initialState.initialDate);
  const [initialValue, setInitialValue] = useState(initialState.initialValue);
  const [steps, setSteps] = useState<TwrStepRow[]>(initialState.steps);
  const [scenarioSource, setScenarioSource] =
    useState<CalculatorScenarioSource>(initialState.source);
  const scenarioInput = useMemo(
    () => ({ initialDate, initialValue, steps }),
    [initialDate, initialValue, steps],
  );
  const parsedInput = useMemo(
    () => parseTwrInput(initialDate, initialValue, steps),
    [initialDate, initialValue, steps],
  );
  const result = parsedInput ? calculatePublicTwr(parsedInput) : null;
  useCalculatorUsageAnalytics(
    calculatorType,
    toAnalyticsResultStatus(result?.status),
  );

  if (!initiallyOpen) {
    return null;
  }

  return (
    <div className="grid min-w-0 gap-6">
      <CalculatorWorkspace
        form={
          <div className="grid min-w-0 gap-6">
            {scenarioSource === 'shared' ? (
              <SharedScenarioNotice
                onReset={() => {
                  setInitialDate(EMPTY_TWR_STATE.initialDate);
                  setInitialValue(EMPTY_TWR_STATE.initialValue);
                  setSteps(EMPTY_TWR_STATE.steps);
                  setScenarioSource('session');
                }}
              />
            ) : null}
            <CalculatorFormShell
              description="Chaque étape correspond à un apport ou retrait. Vous indiquez la valeur avant le mouvement, le mouvement lui-même, puis la valeur connue à la fin de l’étape."
              title="Valorisations nécessaires au TWR"
            >
              <div className="grid gap-4 md:grid-cols-2">
                <DatePickerField
                  label="Date de début de la première période"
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
                      index === 0
                        ? initialDate
                        : (steps[index - 1]?.endDate ?? '')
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
                    onRemove={() => {
                      captureCalculatorAction(
                        calculatorType,
                        ANALYTICS_PUBLIC_ACTIONS.calculatorLineRemoved,
                      );
                      setSteps((currentSteps) =>
                        currentSteps.filter(
                          (currentStep) => currentStep.id !== step.id,
                        ),
                      );
                    }}
                  />
                ))}
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant="secondary"
                  className={CALCULATOR_SECONDARY_BUTTON_CLASS}
                  onClick={() => {
                    captureCalculatorAction(
                      calculatorType,
                      ANALYTICS_PUBLIC_ACTIONS.calculatorLineAdded,
                    );
                    setSteps((currentSteps) => [
                      ...currentSteps,
                      createTwrStepRow(),
                    ]);
                  }}
                >
                  <Plus aria-hidden="true" /> Ajouter une étape
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className={CALCULATOR_SECONDARY_BUTTON_CLASS}
                  onClick={() => {
                    captureCalculatorAction(
                      calculatorType,
                      ANALYTICS_PUBLIC_ACTIONS.calculatorExampleUsed,
                    );
                    setInitialDate(TWR_EXAMPLE.initialDate);
                    setInitialValue(TWR_EXAMPLE.initialValue);
                    setSteps(TWR_EXAMPLE.steps);
                  }}
                >
                  <RotateCcw aria-hidden="true" /> Utiliser un exemple
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className={CALCULATOR_SECONDARY_BUTTON_CLASS}
                  onClick={() => {
                    setInitialDate(EMPTY_TWR_STATE.initialDate);
                    setInitialValue(EMPTY_TWR_STATE.initialValue);
                    setSteps(EMPTY_TWR_STATE.steps);
                  }}
                >
                  <RotateCcw aria-hidden="true" /> Réinitialiser
                </Button>
              </div>
            </CalculatorFormShell>
          </div>
        }
        result={
          <div className="grid min-w-0 gap-4">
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
                Le calcul chaîne uniquement les rendements entre valorisations
                fournies. Il ne remplace pas les valeurs manquantes par une
                estimation.
              </CardDescription>
              {result?.status === 'available' ? (
                <TwrReturnBreakdown periodReturns={result.periodReturns} />
              ) : null}
            </Card>
            {result?.status === 'available' ? (
              <TwrPeriodReturnChart periodReturns={result.periodReturns} />
            ) : null}
          </div>
        }
      />
      <div className="grid min-w-0 gap-6">
        <CalculatorScenarioActions
          calculator="twr"
          currentInput={scenarioInput}
          defaultName="Scénario TWR"
          getResultSummary={getTwrScenarioResultSummary}
          initialSource={scenarioSource}
          onApplyInput={(input) => {
            if (isTwrScenarioInput(input)) {
              setInitialDate(input.initialDate);
              setInitialValue(input.initialValue);
              setSteps(input.steps);
            }
          }}
        />
      </div>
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
    <Card className="min-w-0 border-app-divider-accent-soft bg-app-accent-muted/25 px-5 py-5">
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
        Estime la performance du portefeuille sur la période, hors effet direct
        des apports et retraits.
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
    <Card className="min-w-0 border-app-divider-accent-soft bg-app-accent-muted/25 px-5 py-5">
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
        Rendement annualisé de votre argent, selon les dates d’investissement et
        de récupération.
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
    <Card className="min-w-0 border-app-divider-accent-soft bg-app-accent-muted/25 px-5 py-5">
      <CardTitle size="lg">Résumé des flux</CardTitle>
      <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <SummaryMetric label="Total investi" value={invested} />
        <SummaryMetric
          label="Récupéré hors valeur finale"
          value={recoveredWithoutFinalValue}
        />
        <SummaryMetric label="Valeur finale" value={finalValue} />
        <SummaryMetric label="Gain ou perte nominal" value={nominalGainLoss} />
        <div className="rounded-xl border border-border bg-muted/40 dark:bg-muted/20 px-4 py-3">
          <dt className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
            TRI/XIRR annualisé
          </dt>
          <dd className="mt-1 font-mono text-lg font-semibold text-foreground dark:text-white">
            {result?.status === 'available'
              ? PERCENT_FORMATTER.format(result.value)
              : 'Non calculable'}
          </dd>
        </div>
        <div className="rounded-xl border border-border bg-muted/40 dark:bg-muted/20 px-4 py-3">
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
        Chronologie des flux investisseur
      </figcaption>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">
        Les montants investis sortent de votre poche. Les retraits, revenus et
        la valeur finale représentent l’argent récupéré.
      </p>
      <div aria-hidden="true" className="mt-5 grid gap-3">
        {items.map((flow, index) => {
          const isInvestment = flow.kind === 'investment';
          const barWidth = `${Math.max(10, (flow.amount / maxAmount) * 100)}%`;

          return (
            <div
              key={`${flow.date.toISOString()}-${index}`}
              className="grid gap-2 rounded-lg border border-border bg-muted/40 dark:bg-muted/20 px-3 py-3"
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
      <table className="fixed left-[-10000px] top-auto size-px overflow-hidden">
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
        Chaque barre correspond à une étape réellement valorisée dans le
        formulaire.
      </p>
      <div aria-hidden="true" className="mt-5 grid gap-3">
        {periodReturns.map((periodReturn, index) => {
          const width = `${Math.max(8, (Math.abs(periodReturn) / maxAbsReturn) * 100)}%`;

          return (
            <div
              key={`${index}-${periodReturn}`}
              className="grid gap-2 rounded-lg border border-border bg-muted/40 dark:bg-muted/20 px-3 py-3"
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
      <table className="fixed left-[-10000px] top-auto size-px overflow-hidden">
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
    <div className="mt-5 rounded-xl border border-border bg-muted/40 dark:bg-muted/20 px-4 py-4">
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
        Le TWR total est obtenu en chaînant les performances de chaque étape.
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
      Période mesurée : {periodDays} jours.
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
    <p className="mt-3 rounded-lg border border-app-divider-accent-soft bg-app-accent-muted/60 px-3 py-2 text-xs leading-5 text-foreground dark:text-zinc-200">
      Période courte : le taux annualisé peut amplifier le résultat observé.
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
      {status
        ? getUnavailableLabel(status)
        : 'Complétez les champs pour lancer le calcul.'}
    </p>
  );
}

function PeriodFlowFields({
  flow,
  errors,
  onDraftValidityChange,
  onChange,
  onRemove,
}: {
  flow: PeriodFlowRow;
  errors?: PeriodInputErrors['flows'][string] | undefined;
  onDraftValidityChange: (valid: boolean) => void;
  onChange: (flow: PeriodFlowRow) => void;
  onRemove: () => void;
}) {
  return (
    <div className="grid min-w-0 items-end gap-3 rounded-xl border border-border bg-background/65 p-3 dark:bg-white/[0.03] md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
      <DatePickerField
        error={errors?.date}
        onDraftValidityChange={onDraftValidityChange}
        label="Date"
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
        error={errors?.amount}
        label="Montant"
        value={flow.amount}
        onChange={(amount) => onChange({ ...flow, amount })}
      />
      <div className="flex self-end md:justify-center">
        <RemoveButton onRemove={onRemove} />
      </div>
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
    <div className="grid min-w-0 items-end gap-3 rounded-xl border border-border bg-background/65 p-3 dark:bg-white/[0.03] md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
      <DatePickerField
        label="Date"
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
      <div className="flex self-end md:justify-center">
        <RemoveButton onRemove={onRemove} />
      </div>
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
  const effectiveStartValue = getTwrEffectiveStartValue({
    index,
    previousEndValue,
    step,
  });
  const startDateDescription = getTwrStartDateDescription(index);
  const startValueDescription = getTwrStartValueDescription(
    index,
    step.overrideStartValue,
  );
  const beforeValue = parsePublicAmount(step.valueBeforeFlow);
  const flowAmount = parsePublicAmount(step.flowAmount);
  const automaticAfterValue = getTwrAutomaticAfterValue({
    beforeValue,
    flowAmount,
    flowKind: step.flowKind,
  });
  const [isExpanded, setIsExpanded] = useState(index === 0);
  const summary = getTwrStepSummary({
    flowAmount,
    flowDate: step.flowDate,
    flowKind: step.flowKind,
  });

  return (
    <details
      className="rounded-xl border border-border bg-background/65 p-4 dark:bg-white/[0.03]"
      open={isExpanded}
      onToggle={(event) => setIsExpanded(event.currentTarget.open)}
    >
      <summary className="cursor-pointer list-none rounded-xl border border-border bg-card/70 px-4 py-4 outline-none transition-colors hover:border-app-border-hover hover:bg-muted/35 focus-visible:ring-2 focus-visible:ring-ring/60 [&::-webkit-details-marker]:hidden">
        <span className="flex flex-wrap items-center justify-between gap-3">
          <span>
            <span className="block text-sm font-semibold text-foreground dark:text-white">
              Étape chronologique {index + 1}
            </span>
            <span className="mt-1 block text-sm leading-6 text-muted-foreground">
              {summary}
            </span>
          </span>
          <span className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-xl border border-app-divider-accent-soft bg-app-accent-muted/20 px-3 py-2 text-sm font-medium text-foreground transition-colors dark:text-white">
              <ChevronDown
                aria-hidden="true"
                className={`size-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
              />
              {isExpanded ? 'Masquer les champs' : 'Modifier les champs'}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Supprimer l’étape ${index + 1}`}
              className="size-9 rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              onClick={(event) => {
                event.preventDefault();
                onRemove();
              }}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </span>
        </span>
      </summary>
      <p className="mt-4 text-sm leading-6 text-muted-foreground">
        Pour éviter les doubles saisies, certaines valeurs sont reprises ou
        calculées automatiquement quand elles peuvent l’être sans inventer une
        valorisation de marché.
      </p>
      <ol className="mt-4 grid gap-2 rounded-xl border border-border bg-card/70 px-4 py-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
        {getTwrTimelineLabels(step.flowKind).map((label, itemIndex) => (
          <li key={label} className="relative grid gap-1">
            <span className="font-semibold text-foreground dark:text-white">
              {itemIndex + 1}. {label}
            </span>
            <span className="text-muted-foreground">
              {getTwrTimelineItemDescription(itemIndex)}
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-4 grid min-w-0 gap-3 md:grid-cols-2">
        <AutomaticTwrField
          label="Date de début de cette étape"
          description={startDateDescription}
          value={formatTwrReadonlyDate(currentStartDate)}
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
            variant="secondary"
            className={`${CALCULATOR_SECONDARY_BUTTON_CLASS} justify-self-start`}
            onClick={() =>
              onChange({
                ...step,
                overrideStartValue: !step.overrideStartValue,
                startValue: effectiveStartValue,
              })
            }
          >
            <SlidersHorizontal aria-hidden="true" />
            {getTwrStartOverrideLabel(step.overrideStartValue)}
          </Button>
        ) : null}
        <DatePickerField
          label="Date du versement ou retrait"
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
        <div className="md:col-span-2">
          <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm leading-6 text-muted-foreground">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="block text-xs font-medium uppercase tracking-[0.14em] text-accent">
                  Valeur juste après flux
                </span>
                <span className="mt-1 block font-mono text-base text-foreground dark:text-white">
                  {automaticAfterValue === null
                    ? 'À compléter'
                    : MONEY_FORMATTER.format(automaticAfterValue)}
                </span>
              </div>
              <Button
                type="button"
                variant="secondary"
                className={`${CALCULATOR_SECONDARY_BUTTON_CLASS} min-h-9 px-3 py-1.5`}
                onClick={() =>
                  onChange({
                    ...step,
                    overrideAfterFlow: !step.overrideAfterFlow,
                  })
                }
              >
                <SlidersHorizontal aria-hidden="true" />
                {step.overrideAfterFlow ? 'Revenir au calcul auto' : 'Modifier'}
              </Button>
            </div>
            <span className="mt-2 block text-xs">
              Calculée à partir du montant du mouvement. Modifiez seulement en
              cas de frais, arrondis ou mouvements simultanés.
            </span>
          </div>
        </div>
        {step.overrideAfterFlow ? (
          <TextField
            label="Valeur après flux personnalisée"
            description="À utiliser uniquement si la valeur réelle diffère du calcul automatique."
            value={step.valueAfterFlow}
            onChange={(valueAfterFlow) => onChange({ ...step, valueAfterFlow })}
          />
        ) : null}
        <DatePickerField
          label="Date de fin de cette sous-période"
          value={step.endDate}
          onChange={(endDate) => onChange({ ...step, endDate })}
        />
        <TextField
          label="Valeur à la fin de la période suivante"
          value={step.endValue}
          onChange={(endValue) => onChange({ ...step, endValue })}
        />
      </div>
    </details>
  );
}

function AutomaticTwrField({
  description,
  label,
  value,
}: {
  description: string;
  label: string;
  value: string;
}) {
  return (
    <div className="grid min-w-0 self-start gap-1.5 text-sm font-medium text-foreground dark:text-white">
      <span>{label}</span>
      <div className="rounded-xl border border-app-divider-accent-soft bg-app-accent-muted/20 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-sm text-foreground dark:text-white">
            {value || 'À compléter plus haut'}
          </span>
          <span className="rounded-full border border-app-divider-accent-soft bg-app-accent-muted/30 px-2 py-1 text-xs font-medium text-accent">
            Repris automatiquement
          </span>
        </div>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          {description}
        </p>
      </div>
    </div>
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
    <Card className="min-w-0 bg-card/95 px-5 py-5 sm:px-6 sm:py-6">
      <CardTitle size="lg">{title}</CardTitle>
      <CardDescription className="mt-3 text-foreground/70 dark:text-zinc-300">
        {description}
      </CardDescription>
      <div className="mt-6">{children}</div>
    </Card>
  );
}

function SharedScenarioNotice({ onReset }: { onReset: () => void }) {
  return (
    <Card className="border-app-divider-accent-soft bg-app-accent-muted px-5 py-5 text-foreground dark:text-zinc-100">
      <CardTitle size="lg">Scénario chargé depuis un lien partagé</CardTitle>
      <p className="mt-3 text-sm leading-6 text-foreground dark:text-zinc-200">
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

function AppliedScenarioNotice({
  label,
  onDismiss,
}: {
  label: string;
  onDismiss: () => void;
}) {
  return (
    <div
      aria-live="polite"
      role="status"
      className="rounded-xl border border-app-divider-accent-soft bg-app-accent-muted/35 px-4 py-3 text-sm leading-6 text-foreground dark:text-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p>
          <span className="font-semibold">{label}</span> a été chargé dans le
          formulaire.
        </p>
        <Button
          type="button"
          variant="secondary"
          className={CALCULATOR_SECONDARY_BUTTON_CLASS}
          onClick={onDismiss}
        >
          Masquer
        </Button>
      </div>
    </div>
  );
}

function TextField({
  description,
  error,
  label,
  onChange,
  readOnly = false,
  reserveDescriptionSpace = false,
  value,
}: {
  description?: string | undefined;
  error?: string | undefined;
  label: string;
  onChange: (value: string) => void;
  readOnly?: boolean;
  reserveDescriptionSpace?: boolean;
  value: string;
}) {
  const fieldId = useId();
  const descriptionId = description ? `${fieldId}-help` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;

  return (
    <label className="grid min-w-0 self-start gap-1.5 text-sm font-medium text-foreground dark:text-white">
      {label}
      <Input
        aria-label={label}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={
          [descriptionId, errorId].filter(Boolean).join(' ') || undefined
        }
        autoComplete="off"
        className="h-11 min-h-0 w-full"
        inputMode="decimal"
        readOnly={readOnly}
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {description ? (
        <span
          id={descriptionId}
          className="text-xs leading-5 text-foreground/65 dark:text-zinc-300"
        >
          {description}
        </span>
      ) : reserveDescriptionSpace ? (
        <span aria-hidden="true" className="text-xs leading-5 opacity-0">
          Alignement du champ
        </span>
      ) : null}
      {error ? (
        <span id={errorId} className="text-xs leading-5 text-destructive">
          {error}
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
  const selectedOption = options.find((option) => option.value === value);

  return (
    <label className="grid min-w-0 gap-1.5 text-sm font-medium text-foreground dark:text-white">
      {label}
      <Select
        value={value}
        onValueChange={(nextValue) => {
          if (nextValue !== null) {
            onChange(nextValue);
          }
        }}
      >
        <SelectTrigger
          aria-label={label}
          className={`h-11 min-h-0 w-full min-w-0 overflow-hidden rounded-xl px-4 py-0 ${appFormControlClassName}`}
          size="default"
        >
          <SelectValue className="min-w-0 truncate">
            {selectedOption?.label ?? value}
          </SelectValue>
        </SelectTrigger>
        <SelectContent
          align="start"
          className="rounded-xl border-border bg-card text-foreground dark:text-white"
        >
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value} size="lg">
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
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
      className="mx-auto size-11 rounded-xl"
      onClick={onRemove}
    >
      <Trash2 aria-hidden="true" />
    </Button>
  );
}

function FormActions({
  emphasizeExample,
  onExample,
  onReset,
}: {
  emphasizeExample: boolean;
  onExample: () => void;
  onReset: () => void;
}) {
  return (
    <div className="mb-6 flex flex-wrap gap-3">
      {emphasizeExample ? (
        <ActionButton type="button" variant="accent" onClick={onExample}>
          Utiliser un exemple
        </ActionButton>
      ) : (
        <Button
          type="button"
          variant="secondary"
          className={CALCULATOR_SECONDARY_BUTTON_CLASS}
          onClick={onExample}
        >
          Utiliser un exemple
        </Button>
      )}
      <Button
        type="button"
        variant="secondary"
        className={CALCULATOR_SECONDARY_BUTTON_CLASS}
        onClick={onReset}
      >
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
  return validatePeriodInput(input).parsedInput;
}

function getPeriodExample(focus: 'global' | 'modified-dietz') {
  return focus === 'modified-dietz' ? DIETZ_EXAMPLE : GLOBAL_EXAMPLE;
}

function getPeriodCalculatorKind(
  focus: 'global' | 'modified-dietz',
): CalculatorScenarioKind {
  return focus === 'modified-dietz'
    ? 'modified-dietz'
    : 'portfolio-performance';
}

function getPeriodScenarioDefaultName(
  focus: 'global' | 'modified-dietz',
  startDate: string,
  endDate: string,
) {
  if (focus === 'modified-dietz') {
    return 'Calcul Modified Dietz';
  }

  const parsedStartDate = parsePublicDate(startDate);
  const parsedEndDate = parsePublicDate(endDate);

  return parsedStartDate && parsedEndDate
    ? `Performance du ${DATE_FORMATTER.format(parsedStartDate)} au ${DATE_FORMATTER.format(parsedEndDate)}`
    : 'Performance du portefeuille';
}

function getPeriodResultSummary(
  focus: 'global' | 'modified-dietz',
  input: ReturnType<typeof parsePeriodInput>,
) {
  if (!input) {
    return {
      label: 'Non calculable',
      status: 'Données incomplètes',
      value: null,
    };
  }

  const result = calculatePublicModifiedDietz(input);

  return result.status === 'complete'
    ? {
        label:
          focus === 'modified-dietz'
            ? PERCENT_FORMATTER.format(result.performanceRate)
            : PERCENT_FORMATTER.format(result.performanceRate),
        status: 'Calculable',
        value: result.performanceRate,
      }
    : {
        label: 'Non calculable',
        status: getUnavailableLabel(result.status),
        value: null,
      };
}

function getPeriodScenarioResultSummary(
  focus: 'global' | 'modified-dietz',
  input: CalculatorScenarioInput,
) {
  return getPeriodResultSummary(
    focus,
    isPeriodScenarioInput(input) ? parsePeriodInput(input) : null,
  );
}

function getXirrResultSummary(
  result: ReturnType<typeof calculatePublicXirrFromSpecializedForm> | null,
) {
  return result?.status === 'available'
    ? {
        label: PERCENT_FORMATTER.format(result.value),
        status: 'Calculable',
        value: result.value,
      }
    : {
        label: 'Non calculable',
        status: result
          ? getUnavailableLabel(result.status)
          : 'Données incomplètes',
        value: null,
      };
}

function getXirrScenarioResultSummary(input: CalculatorScenarioInput) {
  if (!isXirrScenarioInput(input)) {
    return getXirrResultSummary(null);
  }

  const parsedFlows = parseXirrFlows(input.flows);
  const hasFinalValue =
    parsedFlows?.some((flow) => flow.kind === 'final_value') ?? false;

  return getXirrResultSummary(
    parsedFlows && hasFinalValue
      ? calculatePublicXirrFromSpecializedForm(parsedFlows)
      : null,
  );
}

function getTwrResultSummary(
  result: ReturnType<typeof calculatePublicTwr> | null,
) {
  return result?.status === 'available'
    ? {
        label: PERCENT_FORMATTER.format(result.value),
        status: 'Calculable',
        value: result.value,
      }
    : {
        label: 'Non calculable',
        status: result
          ? getUnavailableLabel(result.status)
          : 'Données incomplètes',
        value: null,
      };
}

function getTwrScenarioResultSummary(input: CalculatorScenarioInput) {
  if (!isTwrScenarioInput(input)) {
    return getTwrResultSummary(null);
  }

  const parsedInput = parseTwrInput(
    input.initialDate,
    input.initialValue,
    input.steps,
  );

  return getTwrResultSummary(
    parsedInput ? calculatePublicTwr(parsedInput) : null,
  );
}

function isPeriodScenarioInput(
  input: CalculatorScenarioInput,
): input is PeriodScenarioInput {
  return 'startDate' in input && 'endDate' in input && 'flows' in input;
}

function isXirrScenarioInput(
  input: CalculatorScenarioInput,
): input is XirrScenarioInput {
  return 'flows' in input && !('startDate' in input);
}

function isTwrScenarioInput(
  input: CalculatorScenarioInput,
): input is TwrScenarioInput {
  return 'initialDate' in input && 'steps' in input;
}

function getInitialPeriodState(focus: 'global' | 'modified-dietz') {
  const calculator = getPeriodCalculatorKind(focus);
  const scenario = readSharedScenarioFromHash(calculator);
  const input =
    scenario && isPeriodScenarioInput(scenario.input) ? scenario.input : null;

  return buildInitialPeriodState(input);
}

function buildInitialPeriodState(input: PeriodScenarioInput | null) {
  if (input) {
    return {
      endDate: input.endDate,
      endValue: input.endValue,
      flows: input.flows,
      source: 'shared' as const,
      startDate: input.startDate,
      startValue: input.startValue,
    };
  }

  return {
    endDate: EMPTY_PERIOD_STATE.endDate,
    endValue: EMPTY_PERIOD_STATE.endValue,
    flows: EMPTY_PERIOD_STATE.flows,
    source: 'session' as const,
    startDate: EMPTY_PERIOD_STATE.startDate,
    startValue: EMPTY_PERIOD_STATE.startValue,
  };
}

function getInitialXirrState() {
  const scenario = readSharedScenarioFromHash('xirr');
  const input =
    scenario && isXirrScenarioInput(scenario.input) ? scenario.input : null;

  return {
    flows: input?.flows ?? EMPTY_TRI_STATE,
    source: input ? ('shared' as const) : ('session' as const),
  };
}

function getInitialTwrState() {
  const scenario = readSharedScenarioFromHash('twr');
  const input =
    scenario && isTwrScenarioInput(scenario.input) ? scenario.input : null;

  return {
    initialDate: input?.initialDate ?? EMPTY_TWR_STATE.initialDate,
    initialValue: input?.initialValue ?? EMPTY_TWR_STATE.initialValue,
    source: input ? ('shared' as const) : ('session' as const),
    steps: input?.steps ?? EMPTY_TWR_STATE.steps,
  };
}

function readSharedScenarioFromHash(calculator: CalculatorScenarioKind) {
  if (typeof window === 'undefined') {
    return null;
  }

  const result = decodeScenarioHash(window.location.hash);

  return result.status === 'loaded' && result.payload.calculator === calculator
    ? result.payload
    : null;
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
  return createEmptyTwrStepRow(crypto.randomUUID());
}

function createEmptyTwrStepRow(id: string): TwrStepRow {
  return {
    endValue: '',
    endDate: '',
    flowAmount: '',
    flowDate: '',
    flowKind: 'contribution',
    id,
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

function getTwrTimelineItemDescription(index: number) {
  if (index === 1) {
    return 'Performance mesurée';
  }

  if (index === 3) {
    return 'Flux externe';
  }

  return 'Valorisation';
}

function getTwrEffectiveStartValue({
  index,
  previousEndValue,
  step,
}: {
  index: number;
  previousEndValue: string | undefined;
  step: TwrStepRow;
}) {
  if (index > 0 && !step.overrideStartValue) {
    return previousEndValue ?? '';
  }

  return step.startValue;
}

function getTwrAutomaticAfterValue({
  beforeValue,
  flowAmount,
  flowKind,
}: {
  beforeValue: number | null;
  flowAmount: number | null;
  flowKind: PeriodPerformanceFlowKind;
}) {
  if (beforeValue === null || flowAmount === null) {
    return null;
  }

  return calculateValueAfterExternalFlow({
    amount: flowAmount,
    kind: flowKind,
    valueBeforeFlow: beforeValue,
  });
}

function getTwrStepSummary({
  flowAmount,
  flowDate,
  flowKind,
}: {
  flowAmount: number | null;
  flowDate: string;
  flowKind: PeriodPerformanceFlowKind;
}) {
  const flowLabel = flowKind === 'contribution' ? 'Versement' : 'Retrait';
  const amountLabel =
    flowAmount === null
      ? 'montant à compléter'
      : MONEY_FORMATTER.format(flowAmount);
  const dateLabel = flowDate ? ` le ${flowDate}` : '';

  return `${flowLabel} de ${amountLabel}${dateLabel}`;
}

function getTwrStartDateDescription(index: number) {
  return index > 0
    ? 'Cette date reprend la date de fin de l’étape précédente pour garder une chronologie continue.'
    : 'Cette date reprend la date de début de la première période renseignée au-dessus.';
}

function formatTwrReadonlyDate(value: string) {
  const parsedDate = parsePublicDate(value);

  return parsedDate ? DATE_FORMATTER.format(parsedDate) : '';
}

function getTwrStartValueDescription(
  index: number,
  overrideStartValue: boolean,
) {
  return index > 0 && !overrideStartValue
    ? 'Reprise automatique de la valeur finale de l’étape précédente.'
    : undefined;
}

function getTwrStartOverrideLabel(overrideStartValue: boolean) {
  return overrideStartValue
    ? 'Reprendre la valeur précédente'
    : 'Saisir une autre valeur de début';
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

function getUnavailableLabel(status: string) {
  if (status === 'insufficient_performance_data') {
    return 'Ajoutez une valeur de départ, une valeur finale et des dates valides.';
  }

  if (status === 'no_sign_change') {
    return 'Le TRI nécessite au moins un montant investi et un montant récupéré.';
  }

  if (status === 'not_convergent') {
    return 'Le TRI ne peut pas être calculé de manière fiable avec ces flux.';
  }

  if (status === 'invalid_start_value') {
    return 'La valeur de début doit être strictement positive.';
  }

  if (status === 'invalid_flow_value') {
    return 'Vérifiez les valeurs saisies autour du mouvement.';
  }

  if (status === 'invalid_period_factor') {
    return 'Une étape produit un rendement incohérent. Vérifiez les dates et valeurs.';
  }

  return 'Non calculable avec ces données.';
}
