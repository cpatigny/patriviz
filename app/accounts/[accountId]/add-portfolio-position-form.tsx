'use client';

import { useActionState, useEffect, useRef, useState } from 'react';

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
import {
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_POSITION_ASSET_TYPE_LABELS,
} from '@/lib/constants/portfolio';
import {
  isFundLikePortfolioPositionAssetType,
  isPortfolioPositionMetadataFieldRequired,
  type PortfolioPositionMetadataField,
} from '@/lib/portfolio/position-type-metadata';
import {
  MAX_PORTFOLIO_POSITION_LABEL_LENGTH,
  MAX_PORTFOLIO_POSITION_METADATA_TEXT_LENGTH,
  MAX_PORTFOLIO_POSITION_SYMBOL_LENGTH,
  PORTFOLIO_POSITION_ISIN_LENGTH,
} from '@/lib/validation/portfolio';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';

import {
  createPortfolioPositionAction,
  type PortfolioPositionFormState,
} from './actions';
import { AccountDialogFormActions } from './account-detail-section-primitives';

const INITIAL_PORTFOLIO_POSITION_FORM_STATE: PortfolioPositionFormState = {
  focusField: null,
  labelError: null,
  message: null,
  status: 'idle',
};

const DEFAULT_PORTFOLIO_POSITION_ASSET_TYPE =
  PORTFOLIO_POSITION_ASSET_TYPES.etf;

const portfolioPositionTypeOptions = [
  PORTFOLIO_POSITION_ASSET_TYPES.etf,
  PORTFOLIO_POSITION_ASSET_TYPES.stock,
  PORTFOLIO_POSITION_ASSET_TYPES.opcvm,
  PORTFOLIO_POSITION_ASSET_TYPES.sicav,
  PORTFOLIO_POSITION_ASSET_TYPES.fcp,
  PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
  PORTFOLIO_POSITION_ASSET_TYPES.scpi,
  PORTFOLIO_POSITION_ASSET_TYPES.bond,
  PORTFOLIO_POSITION_ASSET_TYPES.crypto,
  PORTFOLIO_POSITION_ASSET_TYPES.cash,
  PORTFOLIO_POSITION_ASSET_TYPES.fund,
  PORTFOLIO_POSITION_ASSET_TYPES.other,
] as const;

/**
 * Controlled form values used to create or edit one portfolio position shell.
 */
export type PortfolioPositionFormValues = {
  accountId: string;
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
  initialValues,
  onCancel,
  onSuccess,
  pendingLabel = 'Ajout...',
  submitLabel = 'Ajouter',
  successMode = 'reset',
}: PortfolioPositionFormProps) {
  const labelInputRef = useRef<HTMLInputElement>(null);
  const isinInputRef = useRef<HTMLInputElement>(null);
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
    action,
    INITIAL_PORTFOLIO_POSITION_FORM_STATE,
  );

  useActionStateFeedback(state, {
    onSuccess: () => {
      if (successMode === 'reset') {
        queueMicrotask(() => {
          setLabel('');
          setAssetType(DEFAULT_PORTFOLIO_POSITION_ASSET_TYPE);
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

  const alertId = 'portfolio-position-form-alert';

  return (
    <PortfolioPositionFormView
      accountId={initialValues.accountId}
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
  );
}

type PortfolioPositionFormViewProps = {
  accountId: string;
  alertId: string;
  assetType: string;
  assetTypeLocked: boolean;
  formAction: (formData: FormData) => void;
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
  const selectedAssetTypeHelp = getPositionAssetTypeHelp(assetType);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="accountId" value={accountId} />
      {positionId ? (
        <input type="hidden" name="positionId" value={positionId} />
      ) : null}

      {state.status === 'error' && state.message ? (
        <StatusAlert
          id={alertId}
          className="rounded-xl !px-4 !py-4"
          variant="error"
          description={state.message}
        />
      ) : null}

      <PositionFormSection
        title="Identification"
        description="Nommez la ligne telle que vous voulez la retrouver dans le compte."
      >
        <div className="space-y-2">
          <FormFieldLabel htmlFor="portfolio-position-label" required>
            Nom de la position
          </FormFieldLabel>
          <Input
            ref={labelInputRef}
            id="portfolio-position-label"
            name="label"
            placeholder="Amundi MSCI World"
            maxLength={MAX_PORTFOLIO_POSITION_LABEL_LENGTH}
            required
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            aria-describedby={state.message ? alertId : undefined}
            aria-invalid={state.labelError ? 'true' : undefined}
            disabled={pending}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <FormFieldLabel htmlFor="portfolio-position-symbol" optional>
              Symbole
            </FormFieldLabel>
            <Input
              id="portfolio-position-symbol"
              name="symbol"
              placeholder={getSymbolPlaceholder(assetType)}
              maxLength={MAX_PORTFOLIO_POSITION_SYMBOL_LENGTH}
              value={symbol}
              onChange={(event) => setSymbol(event.target.value)}
              disabled={pending}
            />
          </div>

          <div className="space-y-2">
            <FormFieldLabel htmlFor="portfolio-position-isin" optional>
              ISIN
            </FormFieldLabel>
            <Input
              ref={isinInputRef}
              id="portfolio-position-isin"
              name="isin"
              placeholder={getIsinPlaceholder(assetType)}
              maxLength={PORTFOLIO_POSITION_ISIN_LENGTH}
              value={isin}
              onChange={(event) => setIsin(event.target.value.toUpperCase())}
              aria-describedby={state.message ? alertId : undefined}
              disabled={pending}
            />
          </div>
        </div>
      </PositionFormSection>

      <PositionFormSection
        title="Suivi"
        description="Le type détermine les champs proposés pour les opérations, les valorisations et les calculs."
      >
        <div className="space-y-2">
          <FormFieldLabel required>Type de position</FormFieldLabel>
          <input type="hidden" name="assetType" value={assetType} />
          <Select
            value={assetType}
            onValueChange={(value) =>
              setAssetType(value ?? DEFAULT_PORTFOLIO_POSITION_ASSET_TYPE)
            }
          >
            <SelectTrigger
              aria-label="Type de position"
              className="w-full border-border bg-muted px-3.5 text-white hover:bg-app-fill-hover"
              size="lg"
              disabled={pending || assetTypeLocked}
            >
              <SelectValue placeholder="Sélectionnez un type">
                {PORTFOLIO_POSITION_ASSET_TYPE_LABELS[
                  assetType as keyof typeof PORTFOLIO_POSITION_ASSET_TYPE_LABELS
                ] ?? 'Sélectionnez un type'}
              </SelectValue>
            </SelectTrigger>
            <SelectContent className="rounded-xl border-border bg-card text-white">
              {portfolioPositionTypeOptions.map((option) => (
                <SelectItem key={option} value={option} size="lg">
                  {PORTFOLIO_POSITION_ASSET_TYPE_LABELS[option]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-sm leading-5 text-muted-foreground">
            {assetTypeLocked
              ? 'Type verrouillé après ajout d’un historique pour préserver la cohérence des opérations et valorisations.'
              : selectedAssetTypeHelp}
          </p>
        </div>
      </PositionFormSection>

      <PositionFormSection
        title="Spécificités"
        description={getPositionSpecificSectionDescription(assetType)}
      >
        <PositionTypeSpecificFields
          assetType={assetType}
          bondCouponRate={bondCouponRate}
          bondIssuer={bondIssuer}
          bondMaturityDate={bondMaturityDate}
          bondNominalValue={bondNominalValue}
          cryptoCustody={cryptoCustody}
          cryptoNetwork={cryptoNetwork}
          disabled={pending}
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
      </PositionFormSection>

      <AccountDialogFormActions
        onCancel={onCancel}
        pending={pending}
        pendingLabel={pendingLabel}
        submitLabel={submitLabel}
      />
    </form>
  );
}

function PositionTypeSpecificFields({
  assetType,
  bondCouponRate,
  bondIssuer,
  bondMaturityDate,
  bondNominalValue,
  cryptoCustody,
  cryptoNetwork,
  disabled,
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
  assetType: string;
  bondCouponRate: string;
  bondIssuer: string;
  bondMaturityDate: string;
  bondNominalValue: string;
  cryptoCustody: string;
  cryptoNetwork: string;
  disabled: boolean;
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
  if (isFundLikePortfolioPositionAssetType(assetType)) {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <OptionalTextField
          disabled={disabled}
          id="portfolio-position-fund-provider"
          label="Société de gestion"
          name="fundProvider"
          placeholder="Amundi, Carmignac, Suravenir..."
          required={isMetadataFieldRequired(assetType, 'fundProvider')}
          value={fundProvider}
          onChange={setFundProvider}
        />
        <OptionalTextField
          disabled={disabled}
          id="portfolio-position-fund-share-class"
          label="Classe / support"
          name="fundShareClass"
          placeholder="Part C, part D, fonds euros..."
          value={fundShareClass}
          onChange={setFundShareClass}
        />
      </div>
    );
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.scpi) {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <OptionalMoneyField
          disabled={disabled}
          id="portfolio-position-scpi-share-price"
          label="Prix de souscription"
          name="scpiSharePrice"
          placeholder="1 135"
          required={isMetadataFieldRequired(assetType, 'scpiSharePrice')}
          value={scpiSharePrice}
          onChange={setScpiSharePrice}
        />
        <OptionalMoneyField
          disabled={disabled}
          id="portfolio-position-scpi-withdrawal-price"
          label="Prix de retrait"
          name="scpiWithdrawalPrice"
          placeholder="1 021,50"
          required={isMetadataFieldRequired(assetType, 'scpiWithdrawalPrice')}
          value={scpiWithdrawalPrice}
          onChange={setScpiWithdrawalPrice}
        />
      </div>
    );
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.bond) {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <OptionalTextField
          disabled={disabled}
          id="portfolio-position-bond-issuer"
          label="Émetteur"
          name="bondIssuer"
          placeholder="État français, entreprise..."
          required={isMetadataFieldRequired(assetType, 'bondIssuer')}
          value={bondIssuer}
          onChange={setBondIssuer}
        />
        <OptionalMoneyField
          disabled={disabled}
          id="portfolio-position-bond-nominal-value"
          label="Nominal"
          name="bondNominalValue"
          placeholder="1 000"
          required={isMetadataFieldRequired(assetType, 'bondNominalValue')}
          value={bondNominalValue}
          onChange={setBondNominalValue}
        />
        <OptionalNumberField
          disabled={disabled}
          id="portfolio-position-bond-coupon-rate"
          label="Coupon annuel (%)"
          name="bondCouponRate"
          placeholder="3,25"
          required={isMetadataFieldRequired(assetType, 'bondCouponRate')}
          step="0.0001"
          value={bondCouponRate}
          onChange={setBondCouponRate}
        />
        <div className="space-y-2">
          <FormFieldLabel
            htmlFor="portfolio-position-bond-maturity-date"
            required={isMetadataFieldRequired(assetType, 'bondMaturityDate')}
          >
            Échéance
          </FormFieldLabel>
          <Input
            id="portfolio-position-bond-maturity-date"
            name="bondMaturityDate"
            type="date"
            required={isMetadataFieldRequired(assetType, 'bondMaturityDate')}
            value={bondMaturityDate}
            onChange={(event) => setBondMaturityDate(event.target.value)}
            disabled={disabled}
          />
        </div>
      </div>
    );
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.crypto) {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <OptionalTextField
          disabled={disabled}
          id="portfolio-position-crypto-network"
          label="Réseau"
          name="cryptoNetwork"
          placeholder="Bitcoin, Ethereum, Polygon..."
          value={cryptoNetwork}
          onChange={setCryptoNetwork}
        />
        <OptionalTextField
          disabled={disabled}
          id="portfolio-position-crypto-custody"
          label="Plateforme"
          name="cryptoCustody"
          placeholder="Coinbase, Kraken, Ledger, wallet personnel..."
          value={cryptoCustody}
          onChange={setCryptoCustody}
        />
      </div>
    );
  }

  if (
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.stock ||
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.etf
  ) {
    return (
      <p className="text-sm leading-5 text-muted-foreground">
        {
          "Aucun champ complémentaire n'est nécessaire. Le symbole et l'ISIN suffisent généralement pour identifier la ligne."
        }
      </p>
    );
  }

  if (
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.cash ||
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.other
  ) {
    return (
      <p className="text-sm leading-5 text-muted-foreground">
        {
          "Aucun champ complémentaire n'est nécessaire. Utilisez le nom pour préciser ce que cette ligne représente dans votre suivi."
        }
      </p>
    );
  }

  return null;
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
    <div className="space-y-2">
      <FormFieldLabel htmlFor={id} optional={!required} required={required}>
        {label}
      </FormFieldLabel>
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
    </div>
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
    <div className="space-y-2">
      <FormFieldLabel htmlFor={id} optional={!required} required={required}>
        {label}
      </FormFieldLabel>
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
    </div>
  );
}

function isMetadataFieldRequired(
  assetType: string,
  field: PortfolioPositionMetadataField,
) {
  return isPortfolioPositionMetadataFieldRequired(assetType, field);
}

function getPositionAssetTypeHelp(assetType: string) {
  if (isFundLikePortfolioPositionAssetType(assetType)) {
    return 'Les fonds, OPCVM, SICAV, FCP et fonds euros sont suivis en montant. La société de gestion est requise pour identifier le support.';
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.scpi) {
    return 'Une SCPI est suivie en nombre de parts. Les prix de souscription et de retrait sont requis pour contextualiser les valorisations.';
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.bond) {
    return "Une obligation est suivie en nombre d'obligations. L'émetteur, le nominal, le coupon et l'échéance sont requis pour identifier le titre.";
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.crypto) {
    return 'Une crypto est suivie en quantité décimale avec une valeur totale en euros lors des valorisations.';
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.cash) {
    return 'Utilisez ce type seulement pour une poche de liquidités suivie comme position distincte du solde espèces calculé depuis les opérations.';
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.other) {
    return 'Utilisez ce type pour une ligne atypique suivie en montant lorsque les autres familles ne conviennent pas.';
  }

  return 'Les actions et ETF sont suivis en quantité entière avec un prix unitaire pour les opérations.';
}

function getPositionSpecificSectionDescription(assetType: string) {
  if (isFundLikePortfolioPositionAssetType(assetType)) {
    return 'Renseignez la société de gestion. La classe ou le support reste optionnel quand il n’apparaît pas dans vos relevés.';
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.scpi) {
    return 'Renseignez les deux prix de part pour rendre les valorisations comparables à vos documents de souscription.';
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.bond) {
    return "Renseignez les caractéristiques qui identifient l'obligation suivie.";
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.crypto) {
    return 'Renseignez le réseau et la plateforme ou le wallet si cela aide à distinguer vos lignes.';
  }

  return 'Aucune information supplémentaire n’est requise pour ce type.';
}

function getSymbolPlaceholder(assetType: string) {
  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.crypto) {
    return 'BTC, ETH, SOL';
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.scpi) {
    return 'CORUM, IROKO...';
  }

  if (isFundLikePortfolioPositionAssetType(assetType)) {
    return 'Code support ou mnémonique';
  }

  return 'CW8, AI, VUSA';
}

function getIsinPlaceholder(assetType: string) {
  if (
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.crypto ||
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.cash ||
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.other
  ) {
    return 'Souvent non applicable';
  }

  return 'LU1681043599';
}
