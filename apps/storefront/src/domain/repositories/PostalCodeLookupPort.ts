/**
 * Normalized address fields returned by a postal code lookup adapter.
 */
export interface PostalCodeAddress {
  postalCode: string;
  street: string;
  neighborhood: string;
  city: string;
  state: string;
}

/**
 * Framework-free port for regional postal code auto-fill lookups.
 */
export interface PostalCodeLookupPort {
  lookup(
    postalCodeDigits: string,
    signal?: AbortSignal,
  ): Promise<PostalCodeAddress | null>;
}
