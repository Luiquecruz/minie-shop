import { useEffect, useRef } from 'react';
import {
  detectCardBrand,
  type InstallmentOption,
  type PaymentMethod,
} from '@minieshop/contracts/checkout/client';
import { Alert } from '@luiquecruz/ui/alert';
import { Button } from '@luiquecruz/ui/button';
import * as Card from '@luiquecruz/ui/card';
import { Field, Input } from '@luiquecruz/ui/input';
import { Select } from '@luiquecruz/ui/select';
import { cn } from '@luiquecruz/ui/tokens';
import { useCurrency } from '../../hooks/useCurrency';
import { useI18n } from '../../i18n';
import {
  formatCardExpiry,
  formatCardNumber,
} from '../../utils/checkoutMasks';
import { CardBrandIcon } from './CardBrandIcon';

export interface CheckoutCardDraft {
  cardNumber: string;
  cardholderName: string;
  expiry: string;
  cvv: string;
  installments: number;
}

export type CheckoutPaymentFieldPath =
  | 'payment.cardNumber'
  | 'payment.cardholderName'
  | 'payment.expiry'
  | 'payment.cvv'
  | 'payment.installments';

export interface CheckoutPaymentSectionProps {
  paymentMethod: PaymentMethod;
  enabledPaymentMethods: readonly PaymentMethod[];
  cardDraft: CheckoutCardDraft;
  installmentSchedule: readonly InstallmentOption[];
  selectedInstallment: InstallmentOption | undefined;
  grandTotalCents: number;
  isSubmitting: boolean;
  isSubmitDisabled: boolean;
  isPaymentDeclined: boolean;
  submitErrorMessage: string | null;
  quoteError: string | null;
  hasCurrencyMismatch: boolean;
  onRetryQuote: () => void;
  onPaymentMethodChange: (method: PaymentMethod) => void;
  onSwitchToPix: () => void;
  onCardFieldChange: (
    path: CheckoutPaymentFieldPath,
    value: string | number,
  ) => void;
  onCardFieldBlur: (path: CheckoutPaymentFieldPath) => void;
  getError: (path: string) => string | undefined;
  registerFieldRef: (
    path: string,
  ) => (el: HTMLInputElement | HTMLSelectElement | null) => void;
}

/**
 * Section 3 — Payment method selection (`pix` vs. `credit_card` with 1x–12x installments)
 * plus deterministic decline recovery and primary order submission CTA.
 */
export function CheckoutPaymentSection({
  paymentMethod,
  enabledPaymentMethods,
  cardDraft,
  installmentSchedule,
  selectedInstallment,
  grandTotalCents,
  isSubmitting,
  isSubmitDisabled,
  isPaymentDeclined,
  submitErrorMessage,
  quoteError,
  hasCurrencyMismatch,
  onRetryQuote,
  onPaymentMethodChange,
  onSwitchToPix,
  onCardFieldChange,
  onCardFieldBlur,
  getError,
  registerFieldRef,
}: CheckoutPaymentSectionProps) {
  const { t } = useI18n();
  const { formatPrice } = useCurrency();
  const declineAlertRef = useRef<HTMLDivElement | null>(null);
  const prevPaymentDeclinedRef = useRef(false);

  useEffect(() => {
    if (isPaymentDeclined && !prevPaymentDeclinedRef.current) {
      declineAlertRef.current?.focus();
    }
    prevPaymentDeclinedRef.current = isPaymentDeclined;
  }, [isPaymentDeclined]);

  const detectedBrand = detectCardBrand(cardDraft.cardNumber);
  const isAmex = detectedBrand === 'amex';
  const maxCvvLength = isAmex ? 4 : 3;
  const supportsPix = enabledPaymentMethods.includes('pix');

  return (
    <section aria-labelledby="checkout-section-3">
      <Card.Root>
        <Card.Header>
          <h2
            id="checkout-section-3"
            className="m-0 text-lg font-extrabold text-fg-heading"
          >
            {t('checkout.section3Title')}
          </h2>
        </Card.Header>

        <Card.Body className="flex flex-col gap-5">
        <div
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          role="radiogroup"
          aria-labelledby="checkout-section-3"
        >
          {enabledPaymentMethods.includes('pix') && (
            <label
              className={cn(
                'flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors',
                paymentMethod === 'pix'
                  ? 'border-brand-border bg-brand-subtle'
                  : 'border-border bg-surface-subtle hover:bg-surface-chip',
              )}
            >
              <input
                type="radio"
                name="checkout-payment-method"
                value="pix"
                checked={paymentMethod === 'pix'}
                onChange={() => onPaymentMethodChange('pix')}
                className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-brand"
              />
              <span className="flex flex-col gap-0.5 text-sm font-bold text-fg-heading">
                {t('checkout.paymentPixTitle')}
                <span className="text-xs font-normal text-fg-muted">
                  {t('checkout.paymentPixSubtitle')}
                </span>
              </span>
            </label>
          )}

          {enabledPaymentMethods.includes('credit_card') && (
            <label
              className={cn(
                'flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors',
                paymentMethod === 'credit_card'
                  ? 'border-brand-border bg-brand-subtle'
                  : 'border-border bg-surface-subtle hover:bg-surface-chip',
              )}
            >
              <input
                type="radio"
                name="checkout-payment-method"
                value="credit_card"
                checked={paymentMethod === 'credit_card'}
                onChange={() => onPaymentMethodChange('credit_card')}
                className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-brand"
              />
              <span className="flex flex-col gap-0.5 text-sm font-bold text-fg-heading">
                {t('checkout.paymentCardTitle')}
                <span className="text-xs font-normal text-fg-muted">
                  {t('checkout.paymentCardSubtitle')}
                </span>
              </span>
            </label>
          )}
        </div>

        {paymentMethod === 'pix' ? (
          <div className="rounded-xl border border-border-subtle bg-surface-subtle p-4 text-sm text-fg">
            {t('checkout.paymentPixInfo')}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field
                id="checkout-card-number"
                label={t('checkout.cardNumberLabel')}
                description={
                  detectedBrand !== 'unknown'
                    ? t('checkout.cardBrandDetected', { brand: detectedBrand })
                    : undefined
                }
                error={getError('payment.cardNumber')}
                errorLiveMode="none"
                required
              >
                {(controlProps) => (
                  <Input
                    {...controlProps}
                    ref={registerFieldRef('payment.cardNumber')}
                    type="text"
                    inputMode="numeric"
                    autoComplete="cc-number"
                    placeholder={t('checkout.cardNumberPlaceholder')}
                    value={cardDraft.cardNumber}
                    endAdornment={<CardBrandIcon brand={detectedBrand} />}
                    onChange={(e) =>
                      onCardFieldChange(
                        'payment.cardNumber',
                        formatCardNumber(e.target.value),
                      )
                    }
                    onBlur={() => onCardFieldBlur('payment.cardNumber')}
                  />
                )}
              </Field>
            </div>

            <div className="sm:col-span-2">
              <Field
                id="checkout-cardholder-name"
                label={t('checkout.cardholderLabel')}
                error={getError('payment.cardholderName')}
                errorLiveMode="none"
                required
              >
                {(controlProps) => (
                  <Input
                    {...controlProps}
                    ref={registerFieldRef('payment.cardholderName')}
                    type="text"
                    autoComplete="cc-name"
                    placeholder={t('checkout.cardholderPlaceholder')}
                    value={cardDraft.cardholderName}
                    onChange={(e) =>
                      onCardFieldChange(
                        'payment.cardholderName',
                        e.target.value,
                      )
                    }
                    onBlur={() => onCardFieldBlur('payment.cardholderName')}
                  />
                )}
              </Field>
            </div>

            <Field
              id="checkout-card-expiry"
              label={t('checkout.expiryLabel')}
              error={getError('payment.expiry')}
              errorLiveMode="none"
              required
            >
              {(controlProps) => (
                <Input
                  {...controlProps}
                  ref={registerFieldRef('payment.expiry')}
                  type="text"
                  inputMode="numeric"
                  autoComplete="cc-exp"
                  placeholder={t('checkout.expiryPlaceholder')}
                  value={cardDraft.expiry}
                  onChange={(e) =>
                    onCardFieldChange(
                      'payment.expiry',
                      formatCardExpiry(e.target.value),
                    )
                  }
                  onBlur={() => onCardFieldBlur('payment.expiry')}
                />
              )}
            </Field>

            <Field
              id="checkout-card-cvv"
              label={t('checkout.cvvLabel')}
              description={
                isAmex
                  ? t('checkout.cvvHintAmex')
                  : t('checkout.cvvHintDefault')
              }
              error={getError('payment.cvv')}
              errorLiveMode="none"
              required
            >
              {(controlProps) => (
                <Input
                  {...controlProps}
                  ref={registerFieldRef('payment.cvv')}
                  type="text"
                  inputMode="numeric"
                  autoComplete="cc-csc"
                  maxLength={maxCvvLength}
                  placeholder={isAmex ? '1234' : t('checkout.cvvPlaceholder')}
                  value={cardDraft.cvv}
                  onChange={(e) =>
                    onCardFieldChange(
                      'payment.cvv',
                      e.target.value.replace(/\D/g, '').slice(0, maxCvvLength),
                    )
                  }
                  onBlur={() => onCardFieldBlur('payment.cvv')}
                />
              )}
            </Field>

            <div className="sm:col-span-2">
              <Field
                id="checkout-installments"
                label={t('checkout.installmentsLabel')}
                description={
                  !hasCurrencyMismatch &&
                  selectedInstallment &&
                  selectedInstallment.hasRemainder
                    ? t('checkout.installmentFirstNote', {
                        first: formatPrice(
                          selectedInstallment.firstInstallmentCents,
                        ),
                        diff:
                          selectedInstallment.firstInstallmentCents -
                          selectedInstallment.installmentCents,
                        rest: formatPrice(selectedInstallment.installmentCents),
                      })
                    : undefined
                }
                error={getError('payment.installments')}
                errorLiveMode="none"
                required
              >
                {(controlProps) => (
                  <Select
                    {...controlProps}
                    ref={registerFieldRef('payment.installments')}
                    value={String(cardDraft.installments)}
                    onChange={(e) =>
                      onCardFieldChange(
                        'payment.installments',
                        Number(e.target.value),
                      )
                    }
                    onBlur={() => onCardFieldBlur('payment.installments')}
                  >
                    {installmentSchedule.map((option) => (
                      <option key={option.count} value={String(option.count)}>
                        {hasCurrencyMismatch
                          ? option.interestRatePercent === 0
                            ? `${option.count}x`
                            : `${option.count}x (+${option.interestRatePercent}%)`
                          : option.interestRatePercent === 0
                            ? t('checkout.installmentInterestFree', {
                                count: option.count,
                                amount: formatPrice(option.installmentCents),
                              })
                            : t('checkout.installmentWithInterest', {
                                count: option.count,
                                amount: formatPrice(option.installmentCents),
                                rate: option.interestRatePercent,
                                total: formatPrice(option.totalCents),
                              })}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </div>
          </div>
        )}

        {isPaymentDeclined && (
          <div
            ref={declineAlertRef}
            tabIndex={-1}
            className="focus:outline-none"
          >
            <Alert
              tone="danger"
              role="alert"
              title={t('checkout.declineTitle')}
              action={
                supportsPix ? (
                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    onClick={onSwitchToPix}
                    className="min-h-11"
                  >
                    {t('checkout.switchToPix')}
                  </Button>
                ) : undefined
              }
            >
              {t('checkout.declineBody')}
            </Alert>
          </div>
        )}

        {submitErrorMessage && !isPaymentDeclined && (
          <Alert tone="danger" role="alert">
            {submitErrorMessage}
          </Alert>
        )}

        {(quoteError !== null || hasCurrencyMismatch) && (
          <Alert
            tone="warning"
            role="alert"
            action={
              quoteError ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={onRetryQuote}
                  className="min-h-11"
                >
                  {t('cart.retry')}
                </Button>
              ) : undefined
            }
          >
            {quoteError ?? t('checkout.quoteMismatchNotice')}
          </Alert>
        )}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          loading={isSubmitting}
          loadingLabel={t('checkout.submittingOrder')}
          disabled={isSubmitDisabled}
          className="min-h-12"
        >
          {hasCurrencyMismatch
            ? t('checkout.submitOrderPending')
            : t('checkout.submitOrder', {
                total: formatPrice(grandTotalCents),
              })}
        </Button>
      </Card.Body>
      </Card.Root>
    </section>
  );
}

export default CheckoutPaymentSection;
