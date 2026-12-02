import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert } from '@luiquecruz/ui/alert';
import { Badge } from '@luiquecruz/ui/badge';
import { Button } from '@luiquecruz/ui/button';
import * as Drawer from '@luiquecruz/ui/drawer';
import { IconButton } from '@luiquecruz/ui/icon-button';
import { Skeleton } from '@luiquecruz/ui/skeleton';
import { Spinner } from '@luiquecruz/ui/spinner';
import type { CartItem as CartItemType } from '../../types';
import { useCart } from '../../hooks/useCart';
import { useCartQuoteSync } from '../../hooks/useCartQuoteSync';
import { useCurrency } from '../../hooks/useCurrency';
import { useDebounce } from '../../hooks/useDebounce';
import {
  translateStockWarning,
  useStockValidationQuery,
} from '../../hooks/useProducts';
import { useI18n } from '../../i18n';
import ProductImage from '../ProductImage/ProductImage';

interface CartItemProps {
  item: CartItemType;
  onUpdateQuantity: (id: string, quantity: number) => void;
  onRemove: (id: string) => void;
  warning?: string;
  isPriceLoading?: boolean;
}

/**
 * Individual Cart Item with debounced React Query availability check and guardrails.
 */
function CartItem({
  item,
  onUpdateQuantity,
  onRemove,
  warning,
  isPriceLoading = false,
}: CartItemProps) {
  const { formatPrice } = useCurrency();
  const { t } = useI18n();
  const [localWarning, setLocalWarning] = useState<{
    key: 'cart.maxStockReached' | 'cart.onlyAvailableInStock';
    max: number;
  } | null>(null);
  const [hasEditedQuantity, setHasEditedQuantity] = useState(false);

  const debouncedQuantity = useDebounce(item.quantity, 300);
  const shouldValidate = hasEditedQuantity && debouncedQuantity === item.quantity;
  const stockQuery = useStockValidationQuery(
    item.slug,
    debouncedQuantity,
    shouldValidate,
  );

  const apiStockWarning =
    shouldValidate && stockQuery.data && !stockQuery.data.available
      ? translateStockWarning(
          stockQuery.data.message,
          () => t('cart.outOfStockWarning'),
          true,
        )
      : shouldValidate && stockQuery.isError
        ? t('cart.stockValidateError')
        : null;

  const translatedPropWarning = translateStockWarning(
    warning,
    () => t('cart.outOfStockWarning'),
  );

  const translatedLocalWarning = localWarning
    ? t(localWarning.key, { max: localWarning.max })
    : null;

  const activeWarning =
    translatedLocalWarning ?? apiStockWarning ?? translatedPropWarning ?? null;
  const isValidating = shouldValidate && stockQuery.isFetching;

  const maxStock = typeof item.stock === 'number' ? item.stock : 99;
  const productPath = `/${item.categorySlug}/${item.slug}`;

  const handleIncrement = (): void => {
    if (item.quantity >= maxStock) {
      setLocalWarning({ key: 'cart.maxStockReached', max: maxStock });
      return;
    }
    setLocalWarning(null);
    setHasEditedQuantity(true);
    onUpdateQuantity(item.id, item.quantity + 1);
  };

  const handleDecrement = (): void => {
    if (item.quantity <= 1) {
      return;
    }
    setLocalWarning(null);
    setHasEditedQuantity(true);
    onUpdateQuantity(item.id, item.quantity - 1);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const rawValue = e.target.value;
    if (rawValue === '') return;

    const parsed = parseInt(rawValue, 10);
    if (Number.isNaN(parsed) || parsed < 1) {
      setLocalWarning(null);
      setHasEditedQuantity(true);
      onUpdateQuantity(item.id, 1);
      return;
    }

    if (parsed > maxStock) {
      setHasEditedQuantity(true);
      onUpdateQuantity(item.id, maxStock);
      setLocalWarning({ key: 'cart.onlyAvailableInStock', max: maxStock });
      return;
    }

    setLocalWarning(null);
    setHasEditedQuantity(true);
    onUpdateQuantity(item.id, parsed);
  };

  const itemTotalCents = item.price.amount * item.quantity;

  return (
    <li
      className="flex gap-3.5 rounded-2xl border border-border bg-surface-subtle p-3"
      data-product-id={item.id}
    >
      <ProductImage
        image={item.image}
        productName={item.name}
        aspectRatio="1 / 1"
        sizes="72px"
        decorative
        className="h-18 w-18 shrink-0 rounded-xl border border-border-subtle"
      />

      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">
            {item.categorySlug}
          </span>
          <IconButton
            variant="ghost"
            size="sm"
            className="min-h-7 min-w-7 rounded-lg p-1 text-fg-muted hover:bg-danger-bg hover:text-danger-fg"
            onClick={() => onRemove(item.id)}
            aria-label={t('miniCart.removeItemAria', { name: item.name })}
          >
            <svg
              width="16"
              height="16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </IconButton>
        </div>

        <Link
          to={productPath}
          className="line-clamp-2 text-sm font-bold leading-snug text-fg-heading no-underline hover:text-brand"
          title={item.name}
        >
          {item.name}
        </Link>

        <div className="flex flex-wrap items-baseline gap-2" aria-busy={isPriceLoading}>
          {isPriceLoading ? (
            <Skeleton
              variant="text"
              aria-hidden={false}
              aria-label={t('miniCart.updatingItemPrice')}
              className="inline-block h-4 w-20"
            />
          ) : (
            <>
              <span className="text-sm font-extrabold tabular-nums text-fg-heading">
                {formatPrice(itemTotalCents, item.price.currency)}
              </span>
              {item.quantity > 1 && (
                <span className="text-xs tabular-nums text-fg-muted">
                  {t('miniCart.unitPriceEach', {
                    price: formatPrice(item.price.amount, item.price.currency),
                  })}
                </span>
              )}
            </>
          )}
        </div>

        {activeWarning && (
          <Alert tone="warning" className="px-2.5 py-1.5 text-xs">
            {activeWarning}
          </Alert>
        )}

        <div className="mt-1 flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center overflow-hidden rounded-lg border border-border bg-surface-input">
            <button
              type="button"
              className="flex h-7 w-7 cursor-pointer items-center justify-center text-fg-heading transition-colors hover:bg-surface-chip disabled:cursor-not-allowed disabled:opacity-40"
              onClick={handleDecrement}
              disabled={item.quantity <= 1}
              aria-label={t('cart.decreaseQty')}
            >
              <svg
                width="12"
                height="12"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19.5 12h-15"
                />
              </svg>
            </button>

            <input
              type="number"
              min="1"
              max={maxStock}
              value={item.quantity}
              onChange={handleInputChange}
              className="h-7 w-10 border-x border-border bg-transparent text-center text-xs font-bold tabular-nums text-fg-heading focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              aria-label={t('cart.qtyLabel')}
            />

            <button
              type="button"
              className="flex h-7 w-7 cursor-pointer items-center justify-center text-fg-heading transition-colors hover:bg-surface-chip disabled:cursor-not-allowed disabled:opacity-40"
              onClick={handleIncrement}
              disabled={item.quantity >= maxStock}
              aria-label={t('cart.increaseQty')}
            >
              <svg
                width="12"
                height="12"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 4.5v15m7.5-7.5h-15"
                />
              </svg>
            </button>
          </div>

          <span className="text-[11px] text-fg-muted">
            {t('miniCart.availableCount', { count: maxStock })}
          </span>

          {isValidating && (
            <Spinner
              size="sm"
              label={t('cart.validatingStockEllipsis')}
              className="text-brand"
            />
          )}
        </div>
      </div>
    </li>
  );
}

export function MiniCart() {
  const {
    items,
    isOpen,
    cartCount,
    subtotal,
    stockWarnings,
    updateQuantity,
    removeFromCart,
    closeCart,
  } = useCart();

  const { currentCurrency, formatPrice } = useCurrency();
  const { t } = useI18n();
  const {
    hasCurrencyMismatch,
    isTotalsLoading,
    quoteError,
    retryQuote,
    isItemPriceLoading,
  } = useCartQuoteSync(isOpen);
  const navigate = useNavigate();
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const [feedbackNotice, setFeedbackNotice] = useState('');
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      closeBtnRef.current?.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const handleCheckout = (): void => {
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    setFeedbackNotice(t('miniCart.checkoutNotice'));
    noticeTimerRef.current = window.setTimeout(() => {
      setFeedbackNotice('');
      noticeTimerRef.current = null;
    }, 3500);
  };

  const handleViewCart = (): void => {
    closeCart();
    navigate('/cart');
  };

  return (
    <Drawer.Root
      open={isOpen}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          closeCart();
        }
      }}
      side="right"
      size="md"
      dialogClassName="mini-cart-dialog minicart--open"
    >
      <Drawer.Header>
        <div className="flex items-center gap-2.5">
          <Drawer.Title>{t('miniCart.title')}</Drawer.Title>
          <Badge tone="brand" size="sm" className="min-w-6 justify-center font-bold">
            {cartCount}
          </Badge>
        </div>

        <Drawer.Close ref={closeBtnRef} aria-label={t('miniCart.closeAria')} />
      </Drawer.Header>

      {feedbackNotice && (
        <Alert
          tone="info"
          role="status"
          className="rounded-none border-x-0 border-t-0 px-5 py-2.5 text-xs"
        >
          {feedbackNotice}
        </Alert>
      )}

      {quoteError && (
        <Alert
          tone="warning"
          className="rounded-none border-x-0 border-t-0 px-5 py-3 text-xs"
          action={
            <Button variant="secondary" size="sm" onClick={retryQuote}>
              {t('cart.retry')}
            </Button>
          }
        >
          {quoteError}
        </Alert>
      )}

      <Drawer.Body className="p-5">
        {items.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 py-12 text-center">
            <h3 className="m-0 text-lg font-bold text-fg-heading">
              {t('miniCart.emptyTitle')}
            </h3>
            <p className="max-w-xs text-sm text-fg-muted">
              {t('miniCart.emptyDesc')}
            </p>
            <Button variant="primary" className="mt-2" onClick={closeCart}>
              {t('miniCart.exploreCatalog')}
            </Button>
          </div>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {items.map((item) => (
              <CartItem
                key={item.id}
                item={item}
                onUpdateQuantity={updateQuantity}
                onRemove={removeFromCart}
                warning={stockWarnings[item.id]}
                isPriceLoading={isItemPriceLoading(item.price.currency)}
              />
            ))}
          </ul>
        )}
      </Drawer.Body>

      {items.length > 0 && (
        <Drawer.Footer className="bg-surface">
          <div className="mb-4 flex flex-col gap-2" aria-busy={isTotalsLoading}>
            <span
              className="sr-only"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              {isTotalsLoading
                ? t('miniCart.liveUpdatingTotals', {
                    currency: currentCurrency,
                  })
                : quoteError || hasCurrencyMismatch
                  ? ''
                  : t('miniCart.liveSubtotalUpdated', {
                      currency: currentCurrency,
                      amount: formatPrice(subtotal, currentCurrency),
                    })}
            </span>
            <div className="flex items-center justify-between text-sm text-fg">
              <span>{t('miniCart.subtotal')}</span>
              <span className="font-semibold tabular-nums text-fg-heading">
                {isTotalsLoading ? (
                  <Skeleton
                    variant="text"
                    aria-hidden={false}
                    aria-label={t('miniCart.updatingSubtotal')}
                    className="inline-block h-4 w-20"
                  />
                ) : hasCurrencyMismatch ? (
                  <span aria-label={t('miniCart.updatingSubtotal')}>—</span>
                ) : (
                  formatPrice(subtotal, currentCurrency)
                )}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-border-subtle pt-2">
              <span className="text-base font-bold text-fg-heading">
                {t('miniCart.total')}
              </span>
              <span className="text-lg font-extrabold tabular-nums text-fg-heading">
                {isTotalsLoading ? (
                  <Skeleton
                    variant="text"
                    aria-hidden={false}
                    aria-label={t('miniCart.updatingTotal')}
                    className="inline-block h-5 w-24"
                  />
                ) : hasCurrencyMismatch ? (
                  <span aria-label={t('miniCart.updatingTotal')}>—</span>
                ) : (
                  formatPrice(subtotal, currentCurrency)
                )}
              </span>
            </div>
            <span className="text-xs text-fg-muted">
              {t('miniCart.taxNote')}
            </span>
          </div>

          <div className="flex flex-col gap-2.5">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={handleCheckout}
              disabled={isTotalsLoading || hasCurrencyMismatch || quoteError !== null}
            >
              {t('miniCart.proceedToCheckout')}
            </Button>

            <Button
              variant="secondary"
              fullWidth
              onClick={handleViewCart}
            >
              {t('miniCart.viewFullCart')}
            </Button>
          </div>
        </Drawer.Footer>
      )}
    </Drawer.Root>
  );
}

export default MiniCart;
