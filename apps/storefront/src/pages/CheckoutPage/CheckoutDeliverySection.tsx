import { BRAZIL_UFS } from '@minieshop/contracts/checkout/client';
import * as Card from '@luiquecruz/ui/card';
import { Field, Input } from '@luiquecruz/ui/input';
import { Select } from '@luiquecruz/ui/select';
import { Spinner } from '@luiquecruz/ui/spinner';
import { cn } from '@luiquecruz/ui/tokens';
import type { AddressFieldKey } from '../../config/checkoutRegionCapabilities';
import { useCartActions, useCartShippingState } from '../../hooks/useCart';
import { useCurrency } from '../../hooks/useCurrency';
import { useI18n } from '../../i18n';
import type { ShippingMethodId } from '../../types';
import { formatCep } from '../../utils/checkoutMasks';

export interface CheckoutAddressValues {
  postalCode: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
}

export type CheckoutAddressFieldPath =
  | 'address.postalCode'
  | 'address.street'
  | 'address.number'
  | 'address.complement'
  | 'address.neighborhood'
  | 'address.city'
  | 'address.state';

export interface CheckoutDeliverySectionProps {
  values: CheckoutAddressValues;
  requiredAddressFields: readonly AddressFieldKey[];
  isLookingUpPostalCode: boolean;
  isTotalsLoading: boolean;
  hasCurrencyMismatch?: boolean;
  getError: (path: string) => string | undefined;
  registerFieldRef: (
    path: string,
  ) => (el: HTMLInputElement | HTMLSelectElement | null) => void;
  onFieldChange: (path: CheckoutAddressFieldPath, value: string) => void;
  onFieldBlur: (path: CheckoutAddressFieldPath) => void;
}

function getShippingCopy(
  id: ShippingMethodId,
  fallbackName: string,
  fallbackEta: string,
  t: ReturnType<typeof useI18n>['t'],
): { name: string; eta: string } {
  switch (id) {
    case 'standard':
      return {
        name: t('cart.shipping.standard.name'),
        eta: t('cart.shipping.standard.eta'),
      };
    case 'express':
      return {
        name: t('cart.shipping.express.name'),
        eta: t('cart.shipping.express.eta'),
      };
    case 'pickup':
      return {
        name: t('cart.shipping.pickup.name'),
        eta: t('cart.shipping.pickup.eta'),
      };
    default:
      return { name: fallbackName, eta: fallbackEta };
  }
}

/**
 * Section 2 — Delivery address with CEP auto-fill and cart-synced shipping method selection.
 */
export function CheckoutDeliverySection({
  values,
  requiredAddressFields,
  isLookingUpPostalCode,
  isTotalsLoading,
  hasCurrencyMismatch = false,
  getError,
  registerFieldRef,
  onFieldChange,
  onFieldBlur,
}: CheckoutDeliverySectionProps) {
  const { t } = useI18n();
  const { formatPrice } = useCurrency();
  const {
    shippingMethod,
    shippingOptions,
    qualifiesForFreeStandard,
    hasFreeShippingCoupon,
  } = useCartShippingState();
  const { setShippingMethod } = useCartActions();

  const isRequired = (key: AddressFieldKey): boolean =>
    requiredAddressFields.includes(key);

  return (
    <section aria-labelledby="checkout-section-2">
      <Card.Root>
        <Card.Header>
          <h2
            id="checkout-section-2"
            className="m-0 text-lg font-extrabold text-fg-heading"
          >
            {t('checkout.section2Title')}
          </h2>
        </Card.Header>
        <Card.Body className="flex flex-col gap-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
          <div className="sm:col-span-2">
            <Field
              id="checkout-postal-code"
              label={t('checkout.postalCodeLabel')}
              description={
                isLookingUpPostalCode
                  ? t('checkout.postalCodeSearching')
                  : undefined
              }
              error={getError('address.postalCode')}
              errorLiveMode="none"
              required={isRequired('postalCode')}
            >
              {(controlProps) => (
                <Input
                  {...controlProps}
                  ref={registerFieldRef('address.postalCode')}
                  type="text"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  placeholder={t('checkout.postalCodePlaceholder')}
                  value={values.postalCode}
                  endAdornment={
                    <span
                      className={cn(
                        'inline-flex h-4 w-4 items-center justify-center transition-opacity',
                        isLookingUpPostalCode ? 'opacity-100' : 'opacity-0',
                      )}
                      aria-hidden="true"
                    >
                      {isLookingUpPostalCode ? (
                        <Spinner size="sm" decorative />
                      ) : null}
                    </span>
                  }
                  onChange={(e) =>
                    onFieldChange(
                      'address.postalCode',
                      formatCep(e.target.value),
                    )
                  }
                  onBlur={() => onFieldBlur('address.postalCode')}
                />
              )}
            </Field>
          </div>

          <div className="sm:col-span-4">
            <Field
              id="checkout-street"
              label={t('checkout.streetLabel')}
              error={getError('address.street')}
              errorLiveMode="none"
              required={isRequired('street')}
            >
              {(controlProps) => (
                <Input
                  {...controlProps}
                  ref={registerFieldRef('address.street')}
                  type="text"
                  autoComplete="street-address"
                  placeholder={t('checkout.streetPlaceholder')}
                  value={values.street}
                  onChange={(e) =>
                    onFieldChange('address.street', e.target.value)
                  }
                  onBlur={() => onFieldBlur('address.street')}
                />
              )}
            </Field>
          </div>

          <div className="sm:col-span-2">
            <Field
              id="checkout-number"
              label={t('checkout.numberLabel')}
              error={getError('address.number')}
              errorLiveMode="none"
              required={isRequired('number')}
            >
              {(controlProps) => (
                <Input
                  {...controlProps}
                  ref={registerFieldRef('address.number')}
                  type="text"
                  inputMode="numeric"
                  placeholder={t('checkout.numberPlaceholder')}
                  value={values.number}
                  onChange={(e) =>
                    onFieldChange('address.number', e.target.value)
                  }
                  onBlur={() => onFieldBlur('address.number')}
                />
              )}
            </Field>
          </div>

          <div className="sm:col-span-4">
            <Field
              id="checkout-complement"
              label={t('checkout.complementLabel')}
              error={getError('address.complement')}
              errorLiveMode="none"
            >
              {(controlProps) => (
                <Input
                  {...controlProps}
                  ref={registerFieldRef('address.complement')}
                  type="text"
                  placeholder={t('checkout.complementPlaceholder')}
                  value={values.complement}
                  onChange={(e) =>
                    onFieldChange('address.complement', e.target.value)
                  }
                  onBlur={() => onFieldBlur('address.complement')}
                />
              )}
            </Field>
          </div>

          <div className="sm:col-span-2">
            <Field
              id="checkout-neighborhood"
              label={t('checkout.neighborhoodLabel')}
              error={getError('address.neighborhood')}
              errorLiveMode="none"
              required={isRequired('neighborhood')}
            >
              {(controlProps) => (
                <Input
                  {...controlProps}
                  ref={registerFieldRef('address.neighborhood')}
                  type="text"
                  placeholder={t('checkout.neighborhoodPlaceholder')}
                  value={values.neighborhood}
                  onChange={(e) =>
                    onFieldChange('address.neighborhood', e.target.value)
                  }
                  onBlur={() => onFieldBlur('address.neighborhood')}
                />
              )}
            </Field>
          </div>

          <div className="sm:col-span-2">
            <Field
              id="checkout-city"
              label={t('checkout.cityLabel')}
              error={getError('address.city')}
              errorLiveMode="none"
              required={isRequired('city')}
            >
              {(controlProps) => (
                <Input
                  {...controlProps}
                  ref={registerFieldRef('address.city')}
                  type="text"
                  autoComplete="address-level2"
                  placeholder={t('checkout.cityPlaceholder')}
                  value={values.city}
                  onChange={(e) => onFieldChange('address.city', e.target.value)}
                  onBlur={() => onFieldBlur('address.city')}
                />
              )}
            </Field>
          </div>

          <div className="sm:col-span-2">
            <Field
              id="checkout-state"
              label={t('checkout.stateLabel')}
              error={getError('address.state')}
              errorLiveMode="none"
              required={isRequired('state')}
            >
              {(controlProps) => (
                <Select
                  {...controlProps}
                  ref={registerFieldRef('address.state')}
                  autoComplete="address-level1"
                  value={values.state}
                  onChange={(e) =>
                    onFieldChange('address.state', e.target.value)
                  }
                  onBlur={() => onFieldBlur('address.state')}
                >
                  <option value="">{t('checkout.statePlaceholder')}</option>
                  {BRAZIL_UFS.map((uf) => (
                    <option key={uf} value={uf}>
                      {uf}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 border-t border-border-subtle pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span
              id="checkout-shipping-label"
              className="text-sm font-bold text-fg-heading"
            >
              {t('checkout.shippingMethodLabel')}
            </span>
            <span className="text-xs text-fg-muted">
              {t('checkout.shippingMethodHint')}
            </span>
          </div>

          <div
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
            role="radiogroup"
            aria-labelledby="checkout-shipping-label"
            aria-busy={isTotalsLoading}
          >
            {shippingOptions.map((option) => {
              const isSelected = shippingMethod === option.id;
              const isFree =
                option.basePriceCents === 0 ||
                hasFreeShippingCoupon ||
                (option.id === 'standard' && qualifiesForFreeStandard);
              const copy = getShippingCopy(
                option.id,
                option.name,
                option.eta,
                t,
              );

              return (
                <label
                  key={option.id}
                  className={cn(
                    'flex min-h-11 cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 transition-colors',
                    isSelected
                      ? 'border-brand-border bg-brand-subtle'
                      : 'border-border bg-surface-subtle hover:bg-surface-chip',
                  )}
                >
                  <input
                    type="radio"
                    name="checkout-shipping-method"
                    value={option.id}
                    checked={isSelected}
                    onChange={() => setShippingMethod(option.id)}
                    className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-brand"
                  />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-sm font-bold text-fg-heading">
                      {copy.name}
                    </span>
                    <span className="text-xs text-fg-muted">{copy.eta}</span>
                  </span>
                  <span
                    className={cn(
                      'shrink-0 text-xs font-bold tabular-nums',
                      !isTotalsLoading && !hasCurrencyMismatch && isFree
                        ? 'text-success'
                        : 'text-fg-heading',
                    )}
                  >
                    {isTotalsLoading
                      ? '...'
                      : hasCurrencyMismatch
                        ? '—'
                        : isFree
                          ? t('checkout.free')
                          : formatPrice(option.basePriceCents)}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      </Card.Body>
      </Card.Root>
    </section>
  );
}

export default CheckoutDeliverySection;
