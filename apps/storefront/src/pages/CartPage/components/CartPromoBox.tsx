import { memo } from 'react';
import { Alert } from '@luiquecruz/ui/alert';
import { Button } from '@luiquecruz/ui/button';
import { Input } from '@luiquecruz/ui/input';
import { cn } from '@luiquecruz/ui/tokens';
import {
  EMPTY_COUPON_ERROR,
  extractInvalidCouponCode,
  PROMO_COUPONS,
  useCartActions,
  useCartPromoState,
} from '../../../hooks/useCart';
import { useI18n } from '../../../i18n';

const SUGGESTED_CODES = Object.keys(PROMO_COUPONS);

/**
 * Memoized promo coupon panel subscribed only to promo coupon slice fields.
 */
export const CartPromoBox = memo(function CartPromoBox() {
  const { couponInput, appliedCoupon, couponError } = useCartPromoState();
  const { setCouponInput, applyCoupon, removeCoupon } = useCartActions();
  const { t } = useI18n();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    applyCoupon();
  };

  const getCouponLabel = (code: string, fallback: string): string => {
    if (code === 'MINIE10') return t('cart.promo.MINIE10');
    if (code === 'MINIE20') return t('cart.promo.MINIE20');
    if (code === 'FREESHIP') return t('cart.promo.FREESHIP');
    return fallback;
  };

  const invalidCouponCode = extractInvalidCouponCode(couponError);
  const displayCouponError =
    couponError === EMPTY_COUPON_ERROR
      ? t('cart.promo.emptyError')
      : invalidCouponCode
        ? t('cart.promo.invalidError', { code: invalidCouponCode })
        : couponError;

  return (
    <section
      className="flex flex-col gap-3.5 rounded-2xl border border-border bg-surface p-5 shadow-card-sm"
      aria-labelledby="cart-promo-heading"
    >
      <div className="flex items-center justify-between">
        <h2 id="cart-promo-heading" className="m-0 text-base font-bold text-fg-heading">
          {t('cart.promoHeading')}
        </h2>
      </div>

      <form className="flex gap-2" onSubmit={handleSubmit}>
        <label htmlFor="cart-coupon-input" className="sr-only">
          {t('cart.promoInputLabel')}
        </label>
        <Input
          id="cart-coupon-input"
          type="text"
          value={couponInput}
          onChange={(e) => setCouponInput(e.target.value)}
          placeholder={t('cart.promoPlaceholder')}
          invalid={Boolean(displayCouponError)}
          className="min-w-0 flex-1"
        />
        <Button type="submit" variant="primary" className="shrink-0">
          {t('cart.promoApply')}
        </Button>
      </form>

      <div className="flex flex-wrap gap-2" aria-label={t('cart.promoChipsAria')}>
        {SUGGESTED_CODES.map((code) => (
          <button
            key={code}
            type="button"
            className={cn(
              'cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-brand',
              appliedCoupon?.code === code
                ? 'border-brand-border bg-brand-subtle text-brand'
                : 'border-border bg-surface-chip text-fg-heading hover:bg-surface-chip-hover',
            )}
            onClick={() => applyCoupon(code)}
          >
            {code}
          </button>
        ))}
      </div>

      {appliedCoupon && (
        <Alert
          tone="success"
          role="status"
          className="px-3.5 py-2.5"
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={removeCoupon}
              aria-label={t('cart.promoRemoveAria', { code: appliedCoupon.code })}
            >
              {t('cart.promoRemove')}
            </Button>
          }
        >
          <div className="flex flex-col gap-0.5">
            <span className="font-mono text-xs font-extrabold text-success-fg">
              {appliedCoupon.code}
            </span>
            <span className="text-xs text-fg">
              {getCouponLabel(appliedCoupon.code, appliedCoupon.label)}
            </span>
          </div>
        </Alert>
      )}

      {displayCouponError && (
        <Alert tone="danger" className="px-3 py-2 text-xs">
          {displayCouponError}
        </Alert>
      )}
    </section>
  );
});

export default CartPromoBox;
