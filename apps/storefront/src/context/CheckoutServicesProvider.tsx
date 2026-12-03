import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  BR_CHECKOUT_CAPABILITIES,
  type CheckoutRegionCapabilities,
} from '../config/checkoutRegionCapabilities';
import type { CheckoutRepository } from '../domain/repositories/CheckoutRepository';
import type { PostalCodeLookupPort } from '../domain/repositories/PostalCodeLookupPort';
import {
  CheckoutServicesContext,
  type CheckoutServicesContextValue,
} from './checkoutServicesContext';

export interface CheckoutServicesProviderProps {
  checkoutRepository: CheckoutRepository;
  postalCodeLookup: PostalCodeLookupPort;
  regionCapabilities?: CheckoutRegionCapabilities;
  children: ReactNode;
}

/**
 * Dependency injection boundary for checkout repositories, postal lookup adapters,
 * regional capabilities, and reference-counted active order submission lock state.
 */
export function CheckoutServicesProvider({
  checkoutRepository,
  postalCodeLookup,
  regionCapabilities = BR_CHECKOUT_CAPABILITIES,
  children,
}: CheckoutServicesProviderProps) {
  const activeSubmissionsRef = useRef(0);
  const [activeSubmissionCount, setActiveSubmissionCount] = useState(0);

  const beginSubmittingOrder = useCallback(() => {
    activeSubmissionsRef.current += 1;
    setActiveSubmissionCount(activeSubmissionsRef.current);
  }, []);

  const endSubmittingOrder = useCallback(() => {
    activeSubmissionsRef.current = Math.max(0, activeSubmissionsRef.current - 1);
    setActiveSubmissionCount(activeSubmissionsRef.current);
  }, []);

  const isSubmittingOrder = activeSubmissionCount > 0;

  const value = useMemo<CheckoutServicesContextValue>(
    () => ({
      checkoutRepository,
      postalCodeLookup,
      regionCapabilities,
      isSubmittingOrder,
      beginSubmittingOrder,
      endSubmittingOrder,
    }),
    [
      checkoutRepository,
      postalCodeLookup,
      regionCapabilities,
      isSubmittingOrder,
      beginSubmittingOrder,
      endSubmittingOrder,
    ],
  );

  return (
    <CheckoutServicesContext.Provider value={value}>
      {children}
    </CheckoutServicesContext.Provider>
  );
}
