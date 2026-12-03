import type { DocumentType, PaymentMethod } from '@minieshop/contracts/checkout/client';

/**
 * Address field keys configurable per regional checkout capability profile.
 */
export type AddressFieldKey =
  | 'postalCode'
  | 'street'
  | 'number'
  | 'complement'
  | 'neighborhood'
  | 'city'
  | 'state';

/**
 * Capability seam controlling regional document types, postal lookup behavior,
 * required address fields, and enabled payment methods without coupling UI to country conditionals.
 *
 * Note: Under `SDD-0008`, `checkoutFormSchema` and `CreateOrderRequestInput` require `'CPF'` (`'BR'`);
 * additional regional document variants will plug in alongside future contract unions.
 */
export interface CheckoutRegionCapabilities {
  country: 'BR' | (string & {});
  supportedDocumentTypes: readonly DocumentType[];
  postalCodeLookupEnabled: boolean;
  requiredAddressFields: readonly AddressFieldKey[];
  enabledPaymentMethods: readonly PaymentMethod[];
}

export const BR_CHECKOUT_CAPABILITIES: CheckoutRegionCapabilities = {
  country: 'BR',
  supportedDocumentTypes: ['CPF'],
  postalCodeLookupEnabled: true,
  requiredAddressFields: [
    'postalCode',
    'street',
    'number',
    'neighborhood',
    'city',
    'state',
  ],
  enabledPaymentMethods: ['pix', 'credit_card'],
};

/**
 * Resolves the checkout region capability profile for a given country code.
 */
export function getCheckoutRegionCapabilities(
  country = 'BR',
): CheckoutRegionCapabilities {
  if (country.toUpperCase() === 'BR') {
    return BR_CHECKOUT_CAPABILITIES;
  }
  return BR_CHECKOUT_CAPABILITIES;
}
