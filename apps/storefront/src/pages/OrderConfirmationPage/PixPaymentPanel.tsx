import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type {
  OrderPixPaymentSummaryDTO,
  OrderStatus,
  SupportedCurrency,
} from '@minieshop/contracts/checkout/client';
import { Alert } from '@luiquecruz/ui/alert';
import { Button } from '@luiquecruz/ui/button';
import * as Card from '@luiquecruz/ui/card';
import { Input } from '@luiquecruz/ui/input';
import { useI18n } from '../../i18n';
import { formatMoney } from '../../utils/money';

export interface PixPaymentPanelProps {
  payment: OrderPixPaymentSummaryDTO;
  orderStatus: OrderStatus;
  totalCents: number;
  currency: SupportedCurrency;
  onExpired?: () => void;
}

interface QrCell {
  x: number;
  y: number;
}

function parseQrCellsFromSvgData(qrSvgData: string): QrCell[] {
  const cells: QrCell[] = [];
  const regex = /<rect\s+x="(\d+)"\s+y="(\d+)"\s+width="1"\s+height="1"\s*\/>/g;
  let match: RegExpExecArray | null = regex.exec(qrSvgData);
  while (match !== null) {
    const x = Number(match[1]);
    const y = Number(match[2]);
    if (Number.isInteger(x) && Number.isInteger(y)) {
      cells.push({ x, y });
    }
    match = regex.exec(qrSvgData);
  }
  return cells;
}

function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Renders simulated Pix QR payment instructions (pure React `<svg>` JSX),
 * copyable Pix code with polite `role="status"` confirmation, and 1-hour
 * expiration countdown / cancelled recovery state.
 */
export function PixPaymentPanel({
  payment,
  orderStatus,
  totalCents,
  currency,
  onExpired,
}: PixPaymentPanelProps) {
  const { locale, t } = useI18n();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'manual'>(
    'idle',
  );
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pixInputRef = useRef<HTMLInputElement | null>(null);
  const expiredNotifiedRef = useRef(false);

  const expiresAtMs = Date.parse(payment.expiresAt);
  const remainingMs = Math.max(0, expiresAtMs - nowMs);
  const isAwaitingPayment = orderStatus === 'awaiting_payment';
  const isExpired =
    orderStatus === 'cancelled' || (isAwaitingPayment && remainingMs <= 0);

  useEffect(() => {
    if (!isAwaitingPayment) {
      return undefined;
    }

    if (remainingMs <= 0) {
      if (!expiredNotifiedRef.current) {
        expiredNotifiedRef.current = true;
        onExpired?.();
      }
      return undefined;
    }

    const intervalId = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => {
      clearInterval(intervalId);
    };
  }, [isAwaitingPayment, remainingMs, onExpired]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const qrCells = useMemo(
    () => parseQrCellsFromSvgData(payment.qrSvgData),
    [payment.qrSvgData],
  );

  const formattedExpiryTime = useMemo(() => {
    try {
      return new Intl.DateTimeFormat(locale, {
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(expiresAtMs));
    } catch {
      return payment.expiresAt;
    }
  }, [locale, expiresAtMs, payment.expiresAt]);

  const handleCopyPix = async (): Promise<void> => {
    let didCopy = false;
    try {
      if (
        typeof navigator !== 'undefined' &&
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === 'function'
      ) {
        await navigator.clipboard.writeText(payment.pixCode);
        didCopy = true;
      }
    } catch {
      didCopy = false;
    }

    if (copyTimerRef.current !== null) {
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }

    if (didCopy) {
      setCopyStatus('copied');
      copyTimerRef.current = setTimeout(() => {
        setCopyStatus('idle');
        copyTimerRef.current = null;
      }, 3000);
      return;
    }

    setCopyStatus('manual');
    pixInputRef.current?.focus();
    pixInputRef.current?.select();
  };

  if (orderStatus === 'confirmed') {
    return (
      <section aria-labelledby="pix-payment-heading">
        <Card.Root className="border-success-border">
          <Card.Header className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="pix-payment-heading"
              className="m-0 text-lg font-extrabold text-fg-heading"
            >
              {t('confirmation.pixHeading')}
            </h2>
            <span className="text-sm font-bold tabular-nums text-success">
              {formatMoney({ amount: totalCents, currency }, locale)}
            </span>
          </Card.Header>
          <Card.Body>
            <Alert tone="success">
              {t('confirmation.status.confirmed')}
            </Alert>
          </Card.Body>
        </Card.Root>
      </section>
    );
  }

  if (isExpired) {
    return (
      <Card.Root className="border-warning-border">
        <Card.Body className="flex flex-col gap-4">
          <Alert tone="warning" title={t('confirmation.pixExpiredTitle')}>
            {t('confirmation.pixExpiredBody')}
          </Alert>
          <div>
            <Button
              variant="primary"
              size="md"
              className="min-h-11 no-underline"
              render={<Link to="/" />}
            >
              {t('confirmation.pixStartNewOrder')}
            </Button>
          </div>
        </Card.Body>
      </Card.Root>
    );
  }

  return (
    <section aria-labelledby="pix-payment-heading">
      <Card.Root>
        <Card.Header className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="pix-payment-heading"
          className="m-0 text-lg font-extrabold text-fg-heading"
        >
          {t('confirmation.pixHeading')}
        </h2>
        <span className="text-sm font-bold tabular-nums text-brand">
          {formatMoney({ amount: totalCents, currency }, locale)}
        </span>
      </Card.Header>

      <Card.Body className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <div className="flex shrink-0 flex-col items-center gap-2 rounded-2xl border border-border bg-white p-4 shadow-card-sm">
          <svg
            viewBox="0 0 21 21"
            className="h-40 w-40 text-black"
            shapeRendering="crispEdges"
            role="img"
            aria-label={t('confirmation.pixHeading')}
          >
            <rect width="21" height="21" fill="#ffffff" />
            <g fill="#111827">
              {qrCells.map((cell) => (
                <rect
                  key={`${cell.x}-${cell.y}`}
                  x={cell.x}
                  y={cell.y}
                  width="1"
                  height="1"
                />
              ))}
            </g>
          </svg>
          <span className="text-xs font-semibold tabular-nums text-neutral-700">
            {t('confirmation.pixCountdown', {
              remaining: formatCountdown(remainingMs),
            })}
          </span>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <p className="m-0 text-sm text-fg">
            {t('confirmation.pixInstructions')}
          </p>
          <p className="m-0 text-xs font-medium text-fg-muted">
            {t('confirmation.pixExpiresAt', { time: formattedExpiryTime })}
          </p>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              ref={pixInputRef}
              readOnly
              aria-label={t('confirmation.pixHeading')}
              value={payment.pixCode}
              className="font-mono text-xs"
            />
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => {
                void handleCopyPix();
              }}
              className="min-h-11 shrink-0"
            >
              {t('confirmation.pixCopyCode')}
            </Button>
          </div>

          <div
            role="status"
            aria-live="polite"
            className={
              copyStatus === 'manual'
                ? 'min-h-5 text-xs font-medium text-fg-muted'
                : 'min-h-5 text-xs font-semibold text-success'
            }
          >
            {copyStatus === 'copied'
              ? t('confirmation.pixCopied')
              : copyStatus === 'manual'
                ? t('confirmation.pixCopyManualFallback')
                : ''}
          </div>
        </div>
      </Card.Body>
      </Card.Root>
    </section>
  );
}

export default PixPaymentPanel;
