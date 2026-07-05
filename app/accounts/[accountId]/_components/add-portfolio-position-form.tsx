'use client';

import {
  useActionState,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';

import { Dialog, DialogContent } from '@/components/ui/dialog';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { StatusAlert } from '@/components/ui/status-alert';
import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import { isBillingQuotaErrorMessage } from '@/lib/billing/billing-quota-messages';
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';
import {
  getDefaultPortfolioPositionAssetTypeForAccountKind,
  getPortfolioAccountAllowedPositionAssetTypes,
} from '@/lib/portfolio/portfolio-position-capabilities';
import {
  getPortfolioPositionAssetTypeLabel,
  getPortfolioPositionAssetTypeHelp,
  getPortfolioPositionIsinPlaceholder,
  getPortfolioPositionMetadataFieldDefinitions,
  getPortfolioPositionSpecificSectionDescription,
  getPortfolioPositionSymbolPlaceholder,
  isPortfolioPositionMetadataFieldRequired,
  type PortfolioPositionMetadataField,
  type PortfolioPositionMetadataFieldDefinition,
} from '@/lib/portfolio/position-type-metadata';
import {
  MAX_PORTFOLIO_POSITION_LABEL_LENGTH,
  MAX_PORTFOLIO_POSITION_METADATA_TEXT_LENGTH,
  MAX_PORTFOLIO_POSITION_SYMBOL_LENGTH,
  PORTFOLIO_POSITION_ISIN_LENGTH,
} from '@/lib/validation/portfolio';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';
import type {
  PortfolioAccountKind,
  PortfolioPositionAssetType,
} from '@/lib/types/portfolio';
import { useBillingQuotaDialogState } from '../../use-billing-quota-dialog-state';

import {
  createPortfolioPositionAction,
  type PortfolioPositionFormState,
} from '../_actions/actions';
import { getPortfolioPositionFormCopy } from './account-detail-copy';
import {
  AccountDialogFormActions,
  AccountFormField,
} from './account-detail-section-primitives';
import { BillingQuotaUpgradeDialogContent } from '../../billing-quota-upgrade-dialog-content';

const INITIAL_PORTFOLIO_POSITION_FORM_STATE: PortfolioPositionFormState = {
  focusField: null,
  labelError: null,
  message: null,
  status: 'idle',
};

/**
 * Controlled form values used to create or edit one portfolio position shell.
 */
export type PortfolioPositionFormValues = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  assetType: string;
  assetTypeLocked?: boolean;
  bondCouponRate: string;
  bondIssuer: string;
  bondMaturityDate: string;
  bondNominalValue: string;
  cryptoCustody: string;
  cryptoNetwork: string;
  fundProvider: string;
  fundShareClass: string;
  isin: string;
  label: string;
  positionId?: string;
  scpiSharePrice: string;
  scpiWithdrawalPrice: string;
  symbol: string;
};

function focusField(
  target: PortfolioPositionFormState['focusField'],
  refs: {
    isin: React.RefObject<HTMLInputElement | null>;
    label: React.RefObject<HTMLInputElement | null>;
  },
) {
  switch (target) {
    case 'label':
      refs.label.current?.focus();
      return;
    case 'isin':
      refs.isin.current?.focus();
      return;
    case null:
      return;
    default:
      return;
  }
}

type PortfolioPositionFormProps = {
  action?: (
    state: PortfolioPositionFormState,
    formData: FormData,
  ) => Promise<PortfolioPositionFormState>;
  initialValues: PortfolioPositionFormValues;
  currentPlan?: BillingPlan;
  onCancel?: () => void;
  onSuccess?: (state: PortfolioPositionFormState) => void;
  pendingLabel?: string;
  submitLabel?: string;
  successMode?: 'close' | 'reset';
};

/**
 * Shared portfolio-position form used for both creation and edition.
 */
export function AddPortfolioPositionForm({
  action = createPortfolioPositionAction,
  currentPlan = BILLING_PLANS.free,
  initialValues,
  onCancel,
  onSuccess,
  pendingLabel = 'Ajout…',
  submitLabel = 'Ajouter',
  successMode = 'reset',
}: PortfolioPositionFormProps) {
  const labelInputRef = useRef<HTMLInputElement>(null);
  const isinInputRef = useRef<HTMLInputElement>(null);
  const formId = useId();
  const [label, setLabel] = useState(initialValues.label);
  const [assetType, setAssetType] = useState<string>(initialValues.assetType);
  const assetTypeLocked = initialValues.assetTypeLocked === true;
  const [bondCouponRate, setBondCouponRate] = useState(
    initialValues.bondCouponRate,
  );
  const [bondIssuer, setBondIssuer] = useState(initialValues.bondIssuer);
  const [bondMaturityDate, setBondMaturityDate] = useState(
    initialValues.bondMaturityDate,
  );
  const [bondNominalValue, setBondNominalValue] = useState(
    initialValues.bondNominalValue,
  );
  const [cryptoCustody, setCryptoCustody] = useState(
    initialValues.cryptoCustody,
  );
  const [cryptoNetwork, setCryptoNetwork] = useState(
    initialValues.cryptoNetwork,
  );
  const [fundProvider, setFundProvider] = useState(initialValues.fundProvider);
  const [fundShareClass, setFundShareClass] = useState(
    initialValues.fundShareClass,
  );
  const [symbol, setSymbol] = useState(initialValues.symbol);
  const [isin, setIsin] = useState(initialValues.isin);
  const [scpiSharePrice, setScpiSharePrice] = useState(
    initialValues.scpiSharePrice,
  );
  const [scpiWithdrawalPrice, setScpiWithdrawalPrice] = useState(
    initialValues.scpiWithdrawalPrice,
  );
  const [state, formAction, pending] = useActionState(
    useCallback(
      async (
        previousState: PortfolioPositionFormState,
        formData: FormData,
      ): Promise<PortfolioPositionFormState> => {
        return action(previousState, formData);
      },
      [action],
    ),
    INITIAL_PORTFOLIO_POSITION_FORM_STATE,
  );
  const quotaDialog = useBillingQuotaDialogState(state);
  const defaultAssetType = getDefaultPortfolioPositionAssetTypeForAccountKind(
    initialValues.accountKind,
  );

  useActionStateFeedback(state, {
    onSuccess: () => {
      if (successMode === 'reset') {
        queueMicrotask(() => {
          setLabel('');
          setAssetType(defaultAssetType);
          setBondCouponRate('');
          setBondIssuer('');
          setBondMaturityDate('');
          setBondNominalValue('');
          setCryptoCustody('');
          setCryptoNetwork('');
          setFundProvider('');
          setFundShareClass('');
          setScpiSharePrice('');
          setScpiWithdrawalPrice('');
          setSymbol('');
          setIsin('');
        });
      }

      labelInputRef.current?.focus();
      onSuccess?.(state);
    },
  });

  useEffect(() => {
    if (state.status === 'success') {
      return;
    }

    focusField(state.focusField, {
      isin: isinInputRef,
      label: labelInputRef,
    });
  }, [state.focusField, state.status]);

  const alertId = `${formId}-portfolio-position-form-alert`;

  return (
    <>
      <PortfolioPositionFormView
        accountId={initialValues.accountId}
        accountKind={initialValues.accountKind}
        alertId={alertId}
        assetType={assetType}
        assetTypeLocked={assetTypeLocked}
        bondCouponRate={bondCouponRate}
        bondIssuer={bondIssuer}
        bondMaturityDate={bondMaturityDate}
        bondNominalValue={bondNominalValue}
        cryptoCustody={cryptoCustody}
        cryptoNetwork={cryptoNetwork}
        formAction={formAction}
        formId={formId}
        fundProvider={fundProvider}
        fundShareClass={fundShareClass}
        isin={isin}
        isinInputRef={isinInputRef}
        label={label}
        labelInputRef={labelInputRef}
        pending={pending}
        pendingLabel={pendingLabel}
        onCancel={onCancel}
        positionId={initialValues.positionId}
        resetUpgradeDialogDismissal={quotaDialog.resetDismissal}
        setAssetType={setAssetType}
        setBondCouponRate={setBondCouponRate}
        setBondIssuer={setBondIssuer}
        setBondMaturityDate={setBondMaturityDate}
        setBondNominalValue={setBondNominalValue}
        setCryptoCustody={setCryptoCustody}
        setCryptoNetwork={setCryptoNetwork}
        setFundProvider={setFundProvider}
        setFundShareClass={setFundShareClass}
        setIsin={setIsin}
        setLabel={setLabel}
        setScpiSharePrice={setScpiSharePrice}
        setScpiWithdrawalPrice={setScpiWithdrawalPrice}
        setSymbol={setSymbol}
        state={state}
        submitLabel={submitLabel}
        scpiSharePrice={scpiSharePrice}
        scpiWithdrawalPrice={scpiWithdrawalPrice}
        symbol={symbol}
      />

      <Dialog open={quotaDialog.open} onOpenChange={quotaDialog.onOpenChange}>
        <DialogContent>
          <BillingQuotaUpgradeDialogContent
            currentPlan={currentPlan}
            reason="positions"
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

type PortfolioPositionFormViewProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  alertId: string;
  assetType: string;
  assetTypeLocked: boolean;
  formAction: (formData: FormData) => void;
  formId: string;
  bondCouponRate: string;
  bondIssuer: string;
  bondMaturityDate: string;
  bondNominalValue: string;
  cryptoCustody: string;
  cryptoNetwork: string;
  fundProvider: string;
  fundShareClass: string;
  isin: string;
  isinInputRef: React.RefObject<HTMLInputElement | null>;
  label: string;
  labelInputRef: React.RefObject<HTMLInputElement | null>;
  pending: boolean;
  pendingLabel: string;
  onCancel?: (() => void) | undefined;
  positionId?: string | undefined;
  resetUpgradeDialogDismissal: () => void;
  setAssetType: React.Dispatch<React.SetStateAction<string>>;
  setBondCouponRate: React.Dispatch<React.SetStateAction<string>>;
  setBondIssuer: React.Dispatch<React.SetStateAction<string>>;
  setBondMaturityDate: React.Dispatch<React.SetStateAction<string>>;
  setBondNominalValue: React.Dispatch<React.SetStateAction<string>>;
  setCryptoCustody: React.Dispatch<React.SetStateAction<string>>;
  setCryptoNetwork: React.Dispatch<React.SetStateAction<string>>;
  setFundProvider: React.Dispatch<React.SetStateAction<string>>;
  setFundShareClass: React.Dispatch<React.SetStateAction<string>>;
  setIsin: React.Dispatch<React.SetStateAction<string>>;
  setLabel: React.Dispatch<React.SetStateAction<string>>;
  setScpiSharePrice: React.Dispatch<React.SetStateAction<string>>;
  setScpiWithdrawalPrice: React.Dispatch<React.SetStateAction<string>>;
  setSymbol: React.Dispatch<React.SetStateAction<string>>;
  scpiSharePrice: string;
  scpiWithdrawalPrice: string;
  state: PortfolioPositionFormState;
  submitLabel: string;
  symbol: string;
};

function PortfolioPositionFormView({
  accountId,
  accountKind,
  alertId,
  assetType,
  assetTypeLocked,
  bondCouponRate,
  bondIssuer,
  bondMaturityDate,
  bondNominalValue,
  cryptoCustody,
  cryptoNetwork,
  formAction,
  formId,
  fundProvider,
  fundShareClass,
  isin,
  isinInputRef,
  label,
  labelInputRef,
  pending,
  pendingLabel,
  onCancel,
  positionId,
  resetUpgradeDialogDismissal,
  setAssetType,
  setBondCouponRate,
  setBondIssuer,
  setBondMaturityDate,
  setBondNominalValue,
  setCryptoCustody,
  setCryptoNetwork,
  setFundProvider,
  setFundShareClass,
  setIsin,
  setLabel,
  setScpiSharePrice,
  setScpiWithdrawalPrice,
  setSymbol,
  scpiSharePrice,
  scpiWithdrawalPrice,
  state,
  submitLabel,
  symbol,
}: PortfolioPositionFormViewProps) {
  const selectedAssetTypeHelp = getPortfolioPositionAssetTypeHelp(
    assetType,
    accountKind,
  );
  const portfolioPositionTypeOptions =
    getPortfolioAccountAllowedPositionAssetTypes(accountKind);
  const copy = getPortfolioPositionFormCopy(accountKind);
  const metadataFieldDefinitions =
    getPortfolioPositionMetadataFieldDefinitions(assetType);

  return (
    <form
      action={formAction}
      className="space-y-4"
      onSubmit={resetUpgradeDialogDismissal}
    >
      <PositionFormHiddenInputs accountId={accountId} positionId={positionId} />
      <PositionFormErrorAlert alertId={alertId} state={state} />

      <PositionIdentificationSection
        alertId={alertId}
        assetType={assetType}
        copy={copy}
        disabled={pending}
        formId={formId}
        isin={isin}
        isinInputRef={isinInputRef}
        label={label}
        labelInputRef={labelInputRef}
        state={state}
        symbol={symbol}
        setIsin={setIsin}
        setLabel={setLabel}
        setSymbol={setSymbol}
      />

      <PositionTrackingSection
        accountKind={accountKind}
        assetType={assetType}
        assetTypeHelp={selectedAssetTypeHelp}
        assetTypeLocked={assetTypeLocked}
        copy={copy}
        disabled={pending}
        options={portfolioPositionTypeOptions}
        setAssetType={setAssetType}
      />

      <PositionMetadataSection
        accountKind={accountKind}
        assetType={assetType}
        bondCouponRate={bondCouponRate}
        bondIssuer={bondIssuer}
        bondMaturityDate={bondMaturityDate}
        bondNominalValue={bondNominalValue}
        cryptoCustody={cryptoCustody}
        cryptoNetwork={cryptoNetwork}
        disabled={pending}
        fieldDefinitions={metadataFieldDefinitions}
        formId={formId}
        fundProvider={fundProvider}
        fundShareClass={fundShareClass}
        scpiSharePrice={scpiSharePrice}
        scpiWithdrawalPrice={scpiWithdrawalPrice}
        setBondCouponRate={setBondCouponRate}
        setBondIssuer={setBondIssuer}
        setBondMaturityDate={setBondMaturityDate}
        setBondNominalValue={setBondNominalValue}
        setCryptoCustody={setCryptoCustody}
        setCryptoNetwork={setCryptoNetwork}
        setFundProvider={setFundProvider}
        setFundShareClass={setFundShareClass}
        setScpiSharePrice={setScpiSharePrice}
        setScpiWithdrawalPrice={setScpiWithdrawalPrice}
      />

      <AccountDialogFormActions
        onCancel={onCancel}
        pending={pending}
        pendingLabel={pendingLabel}
        submitLabel={submitLabel}
      />
    </form>
  );
}

function defaultPortfolioPositionTypeOption(
  options: readonly string[],
): string {
  return options[0] ?? '';
}

type PortfolioPositionFormCopy = ReturnType<
  typeof getPortfolioPositionFormCopy
>;

function PositionFormHiddenInputs({
  accountId,
  positionId,
}: {
  accountId: string;
  positionId?: string | undefined;
}) {
  return (
    <>
      <input type="hidden" name="accountId" value={accountId} />
      {positionId ? (
        <input type="hidden" name="positionId" value={positionId} />
      ) : null}
    </>
  );
}

function PositionFormErrorAlert({
  alertId,
  state,
}: {
  alertId: string;
  state: PortfolioPositionFormState;
}) {
  if (
    state.status !== 'error' ||
    !state.message ||
    isBillingQuotaErrorMessage(state.message)
  ) {
    return null;
  }

  return (
    <StatusAlert
      id={alertId}
      className="rounded-xl !px-4 !py-4"
      variant="error"
      description={state.message}
    />
  );
}

function PositionIdentificationSection({
  alertId,
  assetType,
  copy,
  disabled,
  formId,
  isin,
  isinInputRef,
  label,
  labelInputRef,
  state,
  symbol,
  setIsin,
  setLabel,
  setSymbol,
}: {
  alertId: string;
  assetType: string;
  copy: PortfolioPositionFormCopy;
  disabled: boolean;
  formId: string;
  isin: string;
  isinInputRef: React.RefObject<HTMLInputElement | null>;
  label: string;
  labelInputRef: React.RefObject<HTMLInputElement | null>;
  state: PortfolioPositionFormState;
  symbol: string;
  setIsin: React.Dispatch<React.SetStateAction<string>>;
  setLabel: React.Dispatch<React.SetStateAction<string>>;
  setSymbol: React.Dispatch<React.SetStateAction<string>>;
}) {
  const labelFieldId = `${formId}-portfolio-position-label`;
  const symbolFieldId = `${formId}-portfolio-position-symbol`;
  const isinFieldId = `${formId}-portfolio-position-isin`;

  return (
    <PositionFormSection
      title="Identification"
      description={copy.identificationDescription}
    >
      <AccountFormField id={labelFieldId} label={copy.labelField} required>
        <Input
          ref={labelInputRef}
          id={labelFieldId}
          name="label"
          autoFocus
          placeholder={copy.labelPlaceholder}
          maxLength={MAX_PORTFOLIO_POSITION_LABEL_LENGTH}
          required
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          aria-describedby={state.message ? alertId : undefined}
          aria-invalid={state.labelError ? 'true' : undefined}
          disabled={disabled}
        />
      </AccountFormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <AccountFormField id={symbolFieldId} label="Symbole" optional>
          <Input
            id={symbolFieldId}
            name="symbol"
            placeholder={getPortfolioPositionSymbolPlaceholder(assetType)}
            maxLength={MAX_PORTFOLIO_POSITION_SYMBOL_LENGTH}
            value={symbol}
            onChange={(event) => setSymbol(event.target.value)}
            disabled={disabled}
          />
        </AccountFormField>

        <AccountFormField id={isinFieldId} label="ISIN" optional>
          <Input
            ref={isinInputRef}
            id={isinFieldId}
            name="isin"
            placeholder={getPortfolioPositionIsinPlaceholder(assetType)}
            maxLength={PORTFOLIO_POSITION_ISIN_LENGTH}
            value={isin}
            onChange={(event) => setIsin(event.target.value.toUpperCase())}
            aria-describedby={state.message ? alertId : undefined}
            disabled={disabled}
          />
        </AccountFormField>
      </div>
    </PositionFormSection>
  );
}

function PositionTrackingSection({
  accountKind,
  assetType,
  assetTypeHelp,
  assetTypeLocked,
  copy,
  disabled,
  options,
  setAssetType,
}: {
  accountKind: PortfolioAccountKind;
  assetType: string;
  assetTypeHelp: string;
  assetTypeLocked: boolean;
  copy: PortfolioPositionFormCopy;
  disabled: boolean;
  options: readonly PortfolioPositionAssetType[];
  setAssetType: React.Dispatch<React.SetStateAction<string>>;
}) {
  if (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto &&
    options.length === 1 &&
    options[0] === PORTFOLIO_POSITION_ASSET_TYPES.crypto
  ) {
    return (
      <input
        type="hidden"
        name="assetType"
        value={PORTFOLIO_POSITION_ASSET_TYPES.crypto}
      />
    );
  }

  return (
    <PositionFormSection title="Suivi" description={copy.trackingDescription}>
      <div className="space-y-2">
        <FormFieldLabel required>{copy.typeField}</FormFieldLabel>
        <input type="hidden" name="assetType" value={assetType} />
        <Select
          value={assetType}
          onValueChange={(value) =>
            setAssetType(value ?? defaultPortfolioPositionTypeOption(options))
          }
        >
          <SelectTrigger
            aria-label={copy.typeField}
            className="w-full border-border bg-muted px-3.5 text-white hover:bg-app-fill-hover"
            size="lg"
            disabled={disabled || assetTypeLocked}
          >
            <SelectValue placeholder="Sélectionnez un type">
              {getPortfolioPositionTypeOptionLabel(accountKind, assetType)}
            </SelectValue>
          </SelectTrigger>
          <SelectContent className="rounded-xl border-border bg-card text-white">
            {options.map((option) => (
              <SelectItem key={option} value={option} size="lg">
                {getPortfolioPositionTypeOptionLabel(accountKind, option)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-sm leading-5 text-muted-foreground">
          {assetTypeLocked
            ? 'Type verrouillé après ajout d’un historique pour préserver la cohérence des opérations et valorisations.'
            : assetTypeHelp}
        </p>
      </div>
    </PositionFormSection>
  );
}

function getPortfolioPositionTypeOptionLabel(
  accountKind: PortfolioAccountKind,
  assetType: string,
) {
  return isPortfolioPositionAssetTypeOption(assetType)
    ? getPortfolioPositionAssetTypeLabel(assetType, accountKind)
    : 'Sélectionnez un type';
}

function isPortfolioPositionAssetTypeOption(
  assetType: string,
): assetType is PortfolioPositionAssetType {
  return Object.values(PORTFOLIO_POSITION_ASSET_TYPES).includes(
    assetType as PortfolioPositionAssetType,
  );
}

function PositionMetadataSection({
  accountKind,
  assetType,
  fieldDefinitions,
  ...fieldProps
}: Parameters<typeof PositionTypeSpecificFields>[0]) {
  if (fieldDefinitions.length === 0) {
    return null;
  }

  return (
    <PositionFormSection
      title="Spécificités"
      description={getPortfolioPositionSpecificSectionDescription(
        assetType,
        accountKind,
      )}
    >
      <PositionTypeSpecificFields
        accountKind={accountKind}
        assetType={assetType}
        fieldDefinitions={fieldDefinitions}
        {...fieldProps}
      />
    </PositionFormSection>
  );
}

function PositionTypeSpecificFields({
  accountKind,
  assetType,
  bondCouponRate,
  bondIssuer,
  bondMaturityDate,
  bondNominalValue,
  cryptoCustody,
  cryptoNetwork,
  disabled,
  fieldDefinitions,
  formId,
  fundProvider,
  fundShareClass,
  scpiSharePrice,
  scpiWithdrawalPrice,
  setBondCouponRate,
  setBondIssuer,
  setBondMaturityDate,
  setBondNominalValue,
  setCryptoCustody,
  setCryptoNetwork,
  setFundProvider,
  setFundShareClass,
  setScpiSharePrice,
  setScpiWithdrawalPrice,
}: {
  accountKind: PortfolioAccountKind;
  assetType: string;
  bondCouponRate: string;
  bondIssuer: string;
  bondMaturityDate: string;
  bondNominalValue: string;
  cryptoCustody: string;
  cryptoNetwork: string;
  disabled: boolean;
  fieldDefinitions: readonly PortfolioPositionMetadataFieldDefinition[];
  formId: string;
  fundProvider: string;
  fundShareClass: string;
  scpiSharePrice: string;
  scpiWithdrawalPrice: string;
  setBondCouponRate: React.Dispatch<React.SetStateAction<string>>;
  setBondIssuer: React.Dispatch<React.SetStateAction<string>>;
  setBondMaturityDate: React.Dispatch<React.SetStateAction<string>>;
  setBondNominalValue: React.Dispatch<React.SetStateAction<string>>;
  setCryptoCustody: React.Dispatch<React.SetStateAction<string>>;
  setCryptoNetwork: React.Dispatch<React.SetStateAction<string>>;
  setFundProvider: React.Dispatch<React.SetStateAction<string>>;
  setFundShareClass: React.Dispatch<React.SetStateAction<string>>;
  setScpiSharePrice: React.Dispatch<React.SetStateAction<string>>;
  setScpiWithdrawalPrice: React.Dispatch<React.SetStateAction<string>>;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fieldDefinitions.map((definition) => (
        <PositionMetadataField
          key={definition.field}
          accountKind={accountKind}
          assetType={assetType}
          definition={definition}
          disabled={disabled}
          formId={formId}
          value={getPositionMetadataFieldValue(definition.field, {
            bondCouponRate,
            bondIssuer,
            bondMaturityDate,
            bondNominalValue,
            cryptoCustody,
            cryptoNetwork,
            fundProvider,
            fundShareClass,
            scpiSharePrice,
            scpiWithdrawalPrice,
          })}
          onChange={getPositionMetadataFieldSetter(definition.field, {
            setBondCouponRate,
            setBondIssuer,
            setBondMaturityDate,
            setBondNominalValue,
            setCryptoCustody,
            setCryptoNetwork,
            setFundProvider,
            setFundShareClass,
            setScpiSharePrice,
            setScpiWithdrawalPrice,
          })}
        />
      ))}
    </div>
  );
}

function PositionFormSection({
  children,
  description,
  title,
}: {
  children: React.ReactNode;
  description: string;
  title: string;
}) {
  return (
    <section className="space-y-3">
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-white">{title}</h3>
        <p className="text-sm leading-5 text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}

type PositionMetadataFieldValues = Record<
  PortfolioPositionMetadataField,
  string
>;

type PositionMetadataFieldSetters = Record<
  `set${Capitalize<PortfolioPositionMetadataField>}`,
  React.Dispatch<React.SetStateAction<string>>
>;

function PositionMetadataField({
  accountKind,
  assetType,
  definition,
  disabled,
  formId,
  onChange,
  value,
}: {
  accountKind: PortfolioAccountKind;
  assetType: string;
  definition: PortfolioPositionMetadataFieldDefinition;
  disabled: boolean;
  formId: string;
  onChange: (value: string) => void;
  value: string;
}) {
  const commonProps = {
    disabled,
    id: `${formId}-portfolio-position-${toKebabCase(definition.field)}`,
    label: definition.label,
    name: definition.field,
    placeholder: definition.placeholder ?? '',
    required: isMetadataFieldRequired(assetType, definition.field, accountKind),
    value,
    onChange,
  };

  if (definition.inputKind === 'date') {
    return <PositionMetadataDateField {...commonProps} />;
  }

  if (definition.inputKind === 'money') {
    return <OptionalMoneyField {...commonProps} />;
  }

  if (definition.inputKind === 'percent') {
    return <OptionalNumberField {...commonProps} min="0" step="0.0001" />;
  }

  return <OptionalTextField {...commonProps} />;
}

function PositionMetadataDateField({
  disabled,
  id,
  label,
  name,
  onChange,
  required = false,
  value,
}: Omit<Parameters<typeof OptionalNumberField>[0], 'placeholder' | 'step'>) {
  return (
    <AccountFormField
      id={id}
      label={label}
      optional={!required}
      required={required}
    >
      <Input
        id={id}
        name={name}
        type="date"
        required={required}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
      />
    </AccountFormField>
  );
}

function OptionalTextField({
  disabled,
  id,
  label,
  name,
  onChange,
  placeholder,
  required = false,
  value,
}: {
  disabled: boolean;
  id: string;
  label: string;
  name: string;
  onChange: (value: string) => void;
  placeholder: string;
  required?: boolean;
  value: string;
}) {
  return (
    <AccountFormField
      id={id}
      label={label}
      optional={!required}
      required={required}
    >
      <Input
        id={id}
        name={name}
        placeholder={placeholder}
        maxLength={MAX_PORTFOLIO_POSITION_METADATA_TEXT_LENGTH}
        required={required}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
      />
    </AccountFormField>
  );
}

function OptionalMoneyField(
  props: Omit<Parameters<typeof OptionalNumberField>[0], 'min' | 'step'>,
) {
  return <OptionalNumberField {...props} min="0" step="0.01" />;
}

function OptionalNumberField({
  disabled,
  id,
  label,
  min = '0',
  name,
  onChange,
  placeholder,
  required = false,
  step,
  value,
}: {
  disabled: boolean;
  id: string;
  label: string;
  min?: string;
  name: string;
  onChange: (value: string) => void;
  placeholder: string;
  required?: boolean;
  step: string;
  value: string;
}) {
  return (
    <AccountFormField
      id={id}
      label={label}
      optional={!required}
      required={required}
    >
      <Input
        id={id}
        name={name}
        type="number"
        inputMode="decimal"
        min={min}
        step={step}
        placeholder={placeholder}
        required={required}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
      />
    </AccountFormField>
  );
}

function getPositionMetadataFieldValue(
  field: PortfolioPositionMetadataField,
  values: PositionMetadataFieldValues,
) {
  return values[field];
}

function getPositionMetadataFieldSetter(
  field: PortfolioPositionMetadataField,
  setters: PositionMetadataFieldSetters,
) {
  return setters[`set${capitalize(field)}`];
}

function capitalize<T extends string>(value: T): Capitalize<T> {
  return `${value.slice(0, 1).toUpperCase()}${value.slice(1)}` as Capitalize<T>;
}

function toKebabCase(value: string) {
  return value.replace(/[A-Z]/g, (match) => `-${match.toLowerCase()}`);
}

function isMetadataFieldRequired(
  assetType: string,
  field: PortfolioPositionMetadataField,
  accountKind: PortfolioAccountKind,
) {
  return isPortfolioPositionMetadataFieldRequired(
    assetType,
    field,
    accountKind,
  );
}
