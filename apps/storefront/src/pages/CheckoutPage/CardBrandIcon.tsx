import type { CardBrand } from '@minieshop/contracts/checkout/client';
import { cn } from '@luiquecruz/ui/tokens';

export interface CardBrandIconProps {
  brand: CardBrand;
  className?: string;
}

const BRAND_LABEL: Record<CardBrand, string> = {
  visa: 'Visa',
  mastercard: 'Mastercard',
  elo: 'Elo',
  amex: 'Amex',
  hipercard: 'Hipercard',
  unknown: 'Card',
};

/**
 * Crisp inline vector SVG card brand mark (`aria-hidden="true"`) rendered inside the card input adornment.
 */
export function CardBrandIcon({ brand, className }: CardBrandIconProps) {
  const label = BRAND_LABEL[brand];

  if (brand === 'mastercard') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-md border border-border-subtle bg-surface px-1.5 py-0.5 text-[11px] font-bold tracking-tight text-fg-heading',
          className,
        )}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 16" className="h-3.5 w-5 shrink-0" fill="none">
          <circle cx="9" cy="8" r="6" fill="#EB001B" fillOpacity="0.88" />
          <circle cx="15" cy="8" r="6" fill="#F79E1B" fillOpacity="0.88" />
        </svg>
        <span>{label}</span>
      </span>
    );
  }

  if (brand === 'visa') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-md border border-border-subtle bg-surface px-1.5 py-0.5 text-[11px] font-extrabold tracking-wide text-brand',
          className,
        )}
        aria-hidden="true"
      >
        <svg viewBox="0 0 20 14" className="h-3.5 w-4 shrink-0" fill="none">
          <rect
            x="1"
            y="1"
            width="18"
            height="12"
            rx="2"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path d="M1 5h18" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        <span>{label}</span>
      </span>
    );
  }

  if (brand === 'elo') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-md border border-border-subtle bg-surface px-1.5 py-0.5 text-[11px] font-bold text-fg-heading',
          className,
        )}
        aria-hidden="true"
      >
        <svg viewBox="0 0 18 14" className="h-3.5 w-4 shrink-0" fill="none">
          <circle cx="5" cy="7" r="2.2" fill="#FFCB05" />
          <circle cx="9" cy="7" r="2.2" fill="#00A4E0" />
          <circle cx="13" cy="7" r="2.2" fill="#EF4123" />
        </svg>
        <span>{label}</span>
      </span>
    );
  }

  if (brand === 'amex') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-md border border-info-border bg-info-bg px-1.5 py-0.5 text-[11px] font-bold text-info-fg',
          className,
        )}
        aria-hidden="true"
      >
        <svg viewBox="0 0 18 14" className="h-3.5 w-4 shrink-0" fill="none">
          <rect
            x="1"
            y="1"
            width="16"
            height="12"
            rx="2"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M4.5 9.5 7 4.5l2.5 5M5.3 8h3.4"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span>{label}</span>
      </span>
    );
  }

  if (brand === 'hipercard') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-md border border-danger-border bg-danger-bg px-1.5 py-0.5 text-[11px] font-bold text-danger-fg',
          className,
        )}
        aria-hidden="true"
      >
        <svg viewBox="0 0 18 14" className="h-3.5 w-4 shrink-0" fill="none">
          <rect
            x="1"
            y="1"
            width="16"
            height="12"
            rx="2"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M5 4.5v5M13 4.5v5M5 7h8"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
        <span>{label}</span>
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center text-fg-muted"
      aria-hidden="true"
    >
      <svg viewBox="0 0 20 16" className="h-4 w-5" fill="none">
        <rect
          x="1.25"
          y="2"
          width="17.5"
          height="12"
          rx="2.25"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path d="M1.5 6h17" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </span>
  );
}

export default CardBrandIcon;
