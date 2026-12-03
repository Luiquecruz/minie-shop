import { detectCardBrand } from '@minieshop/contracts/checkout/client';

/**
 * Formats a Brazilian CPF progressively as `000.000.000-00` (max 11 digits).
 */
export function formatCpf(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) {
    return digits;
  }
  if (digits.length <= 6) {
    return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  }
  if (digits.length <= 9) {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  }
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
}

/**
 * Produces a PCI/PII-safe masked CPF preserving only the final two check digits (`***.***.***-XX`).
 */
export function maskCpf(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (digits.length >= 2) {
    return `***.***.***-${digits.slice(-2)}`;
  }
  return '***.***.***-**';
}

/**
 * Formats a Brazilian CEP postal code progressively as `00000-000` (max 8 digits).
 */
export function formatCep(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 5) {
    return digits;
  }
  return `${digits.slice(0, 5)}-${digits.slice(5, 8)}`;
}

/**
 * Formats a 10- or 11-digit Brazilian phone number as `(XX) XXXX-XXXX` or `(XX) XXXXX-XXXX`.
 * Strips a leading `+55` country code only when total digits exceed 11 so DDD `55` stays intact.
 */
export function formatBrazilPhone(value: string): string {
  let digits = value.replace(/\D/g, '');
  if (digits.length > 11 && digits.startsWith('55')) {
    digits = digits.slice(2);
  }
  digits = digits.slice(0, 11);

  if (digits.length === 0) {
    return '';
  }
  if (digits.length <= 2) {
    return digits;
  }
  if (digits.length <= 6) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  }
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

/**
 * Formats a card PAN into spaced digit groups (`4-6-5` up to 15 digits for Amex, `4-4-4-4+` up to 19 digits otherwise).
 */
export function formatCardNumber(value: string): string {
  const rawDigits = value.replace(/\D/g, '');
  if (rawDigits.length === 0) {
    return '';
  }

  if (detectCardBrand(rawDigits) === 'amex') {
    const amexDigits = rawDigits.slice(0, 15);
    if (amexDigits.length <= 4) {
      return amexDigits;
    }
    if (amexDigits.length <= 10) {
      return `${amexDigits.slice(0, 4)} ${amexDigits.slice(4)}`;
    }
    return `${amexDigits.slice(0, 4)} ${amexDigits.slice(4, 10)} ${amexDigits.slice(10, 15)}`;
  }

  const digits = rawDigits.slice(0, 19);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

/**
 * Formats card expiration progressively as `MM/YY` (max 4 digits).
 */
export function formatCardExpiry(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) {
    return digits;
  }
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}`;
}
