import { createContext } from 'react';
import type { CheckoutRegionCapabilities } from '../config/checkoutRegionCapabilities';
import type { CheckoutRepository } from '../domain/repositories/CheckoutRepository';
import type { PostalCodeLookupPort } from '../domain/repositories/PostalCodeLookupPort';

export interface CheckoutServicesContextValue {
  checkoutRepository: CheckoutRepository;
  postalCodeLookup: PostalCodeLookupPort;
  regionCapabilities: CheckoutRegionCapabilities;
  isSubmittingOrder: boolean;
  beginSubmittingOrder: () => void;
  endSubmittingOrder: () => void;
}

export const CheckoutServicesContext =
  createContext<CheckoutServicesContextValue | null>(null);
