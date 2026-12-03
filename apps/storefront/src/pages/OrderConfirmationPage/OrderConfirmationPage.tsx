import { useCallback, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import type { OrderStatus } from '@minieshop/contracts/checkout/client';
import { Alert } from '@luiquecruz/ui/alert';
import { Badge, type BadgeTone } from '@luiquecruz/ui/badge';
import { Button } from '@luiquecruz/ui/button';
import * as Card from '@luiquecruz/ui/card';
import { Container } from '@luiquecruz/ui/container';
import { Skeleton } from '@luiquecruz/ui/skeleton';
import {
  useCheckoutServices,
  useOrderConfirmationQuery,
} from '../../hooks/useCheckout';
import { useI18n } from '../../i18n';
import { formatCep } from '../../utils/checkoutMasks';
import { formatMoney } from '../../utils/money';
import { CardBrandIcon } from '../CheckoutPage/CardBrandIcon';
import { PixPaymentPanel } from './PixPaymentPanel';

function getStatusBadgeTone(status: OrderStatus): BadgeTone {
  switch (status) {
    case 'confirmed':
      return 'success';
    case 'awaiting_payment':
      return 'warning';
    case 'cancelled':
      return 'danger';
  }
}

/**
 * Order Confirmation Page (`/checkout/confirmation/:orderId`) displaying simulated
 * order details, Pix QR / 1-hour expiration panel or safe credit card summary,
 * masked customer document, pricing breakdown, and post-purchase account teaser.
 */
export function OrderConfirmationPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const { locale, t } = useI18n();
  const { checkoutRepository } = useCheckoutServices();
  const orderQuery = useOrderConfirmationQuery(orderId);
  const [expiredOrderId, setExpiredOrderId] = useState<string | null>(null);

  const handlePixExpired = useCallback(() => {
    if (orderId) {
      setExpiredOrderId(orderId);
    }
  }, [orderId]);

  const order = orderQuery.data;

  const formattedCreatedAt = useMemo(() => {
    if (!order) {
      return '';
    }
    try {
      return new Intl.DateTimeFormat(locale, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(order.createdAt));
    } catch {
      return order.createdAt;
    }
  }, [locale, order]);

  if (orderQuery.isPending) {
    return (
      <Container className="py-8 lg:py-10" aria-busy="true">
        <Helmet>
          <title>{t('confirmation.metaTitle')}</title>
          <meta
            name="description"
            content={t('confirmation.metaDescription')}
          />
        </Helmet>
        <div className="flex flex-col gap-5">
          <Skeleton className="h-16 w-full rounded-2xl" />
          <Skeleton className="h-44 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      </Container>
    );
  }

  if (orderQuery.isError) {
    return (
      <Container className="py-10 lg:py-14">
        <Helmet>
          <title>{t('confirmation.metaTitle')}</title>
          <meta
            name="description"
            content={t('confirmation.metaDescription')}
          />
        </Helmet>
        <div className="mx-auto flex max-w-lg flex-col gap-4">
          <Alert tone="danger" title={t('confirmation.loadErrorTitle')}>
            {t('confirmation.loadErrorBody')}
          </Alert>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button
              variant="primary"
              size="lg"
              className="min-h-11"
              onClick={() => {
                void orderQuery.refetch();
              }}
            >
              {t('confirmation.retryLoad')}
            </Button>
            <Button
              variant="secondary"
              size="lg"
              className="min-h-11 no-underline"
              render={<Link to="/" />}
            >
              {t('confirmation.backToCatalog')}
            </Button>
          </div>
        </div>
      </Container>
    );
  }

  if (!order) {
    return (
      <Container className="py-10 lg:py-14">
        <Helmet>
          <title>{t('confirmation.metaTitle')}</title>
          <meta
            name="description"
            content={t('confirmation.metaDescription')}
          />
        </Helmet>
        <Card.Root className="mx-auto flex max-w-lg flex-col items-center gap-3 rounded-3xl p-8 text-center">
          <h1 className="m-0 text-2xl font-extrabold text-fg-heading">
            {t('confirmation.notFoundTitle')}
          </h1>
          <p className="m-0 text-sm text-fg-muted">
            {t('confirmation.notFoundBody')}
          </p>
          <Button
            variant="primary"
            size="lg"
            className="mt-2 min-h-11 no-underline"
            render={<Link to="/" />}
          >
            {t('confirmation.backToCatalog')}
          </Button>
        </Card.Root>
      </Container>
    );
  }

  const isExpiredLocally = Boolean(orderId && expiredOrderId === orderId);
  const effectiveStatus: OrderStatus =
    isExpiredLocally &&
    order.payment.method === 'pix' &&
    order.status === 'awaiting_payment'
      ? 'cancelled'
      : order.status;

  const statusLabel = t(`confirmation.status.${effectiveStatus}`);

  const isMemoryOnly = Boolean(
    checkoutRepository.isMemoryOnlyOrder?.(order.orderId),
  );

  return (
    <Container className="py-8 lg:py-10">
      <Helmet>
        <title>{t('confirmation.metaTitle')}</title>
        <meta name="description" content={t('confirmation.metaDescription')} />
      </Helmet>

      <div className="flex flex-col gap-6">
        <Alert tone="info" title={t('confirmation.simulationNoticeTitle')}>
          {t('confirmation.simulationNoticeBody')}
        </Alert>

        {isMemoryOnly && (
          <Alert tone="warning">{t('confirmation.memoryOnlyNotice')}</Alert>
        )}

        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-subtle pb-5">
          <div className="flex flex-col gap-1">
            <h1 className="m-0 text-2xl font-extrabold tracking-tight text-fg-heading sm:text-3xl">
              {t('confirmation.title')}
            </h1>
            <p className="m-0 text-sm text-fg-muted">
              <span className="font-semibold text-fg-heading">
                {t('confirmation.orderNumberLabel')}:
              </span>{' '}
              <span className="font-mono font-bold text-fg-heading">
                {order.orderNumber}
              </span>{' '}
              · {t('confirmation.placedAtLabel')} {formattedCreatedAt}
            </p>
          </div>
          <Badge tone={getStatusBadgeTone(effectiveStatus)}>
            {statusLabel}
          </Badge>
        </div>

        {order.payment.method === 'pix' && (
          <PixPaymentPanel
            key={order.orderId}
            payment={order.payment}
            orderStatus={effectiveStatus}
            totalCents={order.pricing.total.amount}
            currency={order.currency}
            onExpired={handlePixExpired}
          />
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card.Root>
            <Card.Header>
              <h2 className="m-0 text-base font-extrabold text-fg-heading">
                {t('confirmation.customerHeading')}
              </h2>
            </Card.Header>
            <Card.Body className="flex flex-col gap-1.5 text-sm text-fg">
              <p className="m-0 font-bold text-fg-heading">
                {order.customer.fullName}
              </p>
              <p className="m-0">{order.customer.email}</p>
              <p className="m-0">{order.customer.phone}</p>
              <p className="m-0 text-xs text-fg-muted">
                {t('confirmation.documentLabel')}:{' '}
                <span className="font-mono font-semibold text-fg-heading">
                  {order.customer.document.maskedValue}
                </span>
              </p>
            </Card.Body>
          </Card.Root>

          <Card.Root>
            <Card.Header>
              <h2 className="m-0 text-base font-extrabold text-fg-heading">
                {t('confirmation.addressHeading')}
              </h2>
            </Card.Header>
            <Card.Body className="flex flex-col gap-1.5 text-sm text-fg">
              <p className="m-0 font-semibold text-fg-heading">
                {order.address.street}, {order.address.number}
                {order.address.complement
                  ? ` — ${order.address.complement}`
                  : ''}
              </p>
              <p className="m-0">
                {order.address.neighborhood} · {order.address.city}/
                {order.address.state}
              </p>
              <p className="m-0 font-mono text-xs text-fg-muted">
                CEP {formatCep(order.address.postalCode)}
              </p>
            </Card.Body>
          </Card.Root>
        </div>

        {order.payment.method === 'credit_card' && (
          <Card.Root>
            <Card.Header>
              <h2 className="m-0 text-base font-extrabold text-fg-heading">
                {t('confirmation.paymentHeading')}
              </h2>
            </Card.Header>
            <Card.Body className="flex flex-wrap items-center justify-between gap-4 text-sm">
              <div className="flex items-center gap-3">
                <CardBrandIcon brand={order.payment.brand} />
                <div>
                  <p className="m-0 font-bold text-fg-heading">
                    {t('confirmation.cardSummaryLabel', {
                      brand: order.payment.brand.toUpperCase(),
                      last4: order.payment.last4,
                    })}
                  </p>
                  <p className="m-0 text-xs text-fg-muted">
                    {order.payment.cardholderName}
                  </p>
                </div>
              </div>
              <div className="text-right tabular-nums">
                <p className="m-0 font-semibold text-fg-heading">
                  {order.payment.hasRemainder
                    ? t('confirmation.cardInstallmentsSummary', {
                        count: order.payment.installments,
                        first: formatMoney(
                          {
                            amount: order.payment.firstInstallmentCents,
                            currency: order.currency,
                          },
                          locale,
                        ),
                        rest: formatMoney(
                          {
                            amount: order.payment.installmentCents,
                            currency: order.currency,
                          },
                          locale,
                        ),
                      })
                    : `${order.payment.installments}x ${formatMoney(
                        {
                          amount: order.payment.installmentCents,
                          currency: order.currency,
                        },
                        locale,
                      )}`}
                </p>
              </div>
            </Card.Body>
          </Card.Root>
        )}

        <Card.Root>
          <Card.Header>
            <h2 className="m-0 text-base font-extrabold text-fg-heading">
              {t('confirmation.itemsHeading')}
            </h2>
          </Card.Header>
          <Card.Body className="flex flex-col gap-4">
            <ul className="m-0 flex list-none flex-col gap-3 border-b border-border-subtle p-0 pb-4">
              {order.items.map((item) => (
                <li
                  key={item.productId}
                  className="flex items-center justify-between gap-4 text-sm"
                >
                  <div className="min-w-0 flex-1">
                    <p className="m-0 truncate font-semibold text-fg-heading">
                      {item.name}
                    </p>
                    <p className="m-0 text-xs text-fg-muted">
                      {item.quantity}x · {formatMoney(item.unitPrice, locale)}
                    </p>
                  </div>
                  <span className="shrink-0 font-bold tabular-nums text-fg-heading">
                    {formatMoney(item.lineTotal, locale)}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="m-0 flex flex-col gap-2 text-sm">
              <div className="flex items-center justify-between gap-2 text-fg">
                <dt>{t('checkout.subtotal')}</dt>
                <dd className="m-0 font-semibold tabular-nums text-fg-heading">
                  {formatMoney(order.pricing.subtotal, locale)}
                </dd>
              </div>

              {order.pricing.discount.amount > 0 && (
                <div className="flex items-center justify-between gap-2 text-success">
                  <dt>
                    {t('checkout.discount', {
                      code: order.pricing.promoCode ?? '',
                    })}
                  </dt>
                  <dd className="m-0 font-bold tabular-nums">
                    -{formatMoney(order.pricing.discount, locale)}
                  </dd>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 text-fg">
                <dt>
                  {t('checkout.shipping', {
                    name: t(`cart.shipping.${order.shippingMethod}.name`),
                  })}
                </dt>
                <dd className="m-0 font-semibold tabular-nums text-fg-heading">
                  {order.pricing.shipping.amount === 0 ? (
                    <span className="text-success">{t('checkout.free')}</span>
                  ) : (
                    formatMoney(order.pricing.shipping, locale)
                  )}
                </dd>
              </div>

              {order.pricing.installmentInterest.amount > 0 && (
                <div className="flex items-center justify-between gap-2 text-fg">
                  <dt>{t('checkout.installmentInterest')}</dt>
                  <dd className="m-0 font-semibold tabular-nums text-fg-heading">
                    +{formatMoney(order.pricing.installmentInterest, locale)}
                  </dd>
                </div>
              )}

              <div className="mt-1 flex items-center justify-between gap-2 border-t border-border-subtle pt-3 text-base font-extrabold text-fg-heading">
                <dt>{t('checkout.total')}</dt>
                <dd className="m-0 tabular-nums">
                  {formatMoney(order.pricing.total, locale)}
                </dd>
              </div>
            </dl>
          </Card.Body>
        </Card.Root>

        <Card.Root className="bg-surface-subtle">
          <Card.Body className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex max-w-xl flex-col gap-1">
              <h2 className="m-0 text-base font-bold text-fg-heading">
                {t('confirmation.accountTeaserTitle')}
              </h2>
              <p className="m-0 text-sm text-fg-muted">
                {t('confirmation.accountTeaserBody')}
              </p>
            </div>
            <Button
              variant="secondary"
              size="md"
              className="min-h-11 no-underline"
              render={<Link to="/" />}
            >
              {t('confirmation.continueShopping')}
            </Button>
          </Card.Body>
        </Card.Root>
      </div>
    </Container>
  );
}

export default OrderConfirmationPage;
