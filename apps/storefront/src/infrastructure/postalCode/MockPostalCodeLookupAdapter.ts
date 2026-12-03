import type {
  PostalCodeAddress,
  PostalCodeLookupPort,
} from '../../domain/repositories/PostalCodeLookupPort';

const DEFAULT_FIXTURES: Record<string, PostalCodeAddress> = {
  '01001000': {
    postalCode: '01001000',
    street: 'Praca da Se',
    neighborhood: 'Se',
    city: 'Sao Paulo',
    state: 'SP',
  },
  '20040020': {
    postalCode: '20040020',
    street: 'Rua da Assembleia',
    neighborhood: 'Centro',
    city: 'Rio de Janeiro',
    state: 'RJ',
  },
  '30130010': {
    postalCode: '30130010',
    street: 'Praca Sete de Setembro',
    neighborhood: 'Centro',
    city: 'Belo Horizonte',
    state: 'MG',
  },
};

export interface MockPostalCodeLookupAdapterOptions {
  fixtures?: Record<string, PostalCodeAddress | null>;
}

/**
 * Deterministic offline postal code lookup adapter for Vitest and CI environments.
 */
export class MockPostalCodeLookupAdapter implements PostalCodeLookupPort {
  private readonly fixtures: Record<string, PostalCodeAddress | null>;

  constructor(options: MockPostalCodeLookupAdapterOptions = {}) {
    this.fixtures = {
      ...DEFAULT_FIXTURES,
      ...options.fixtures,
    };
  }

  async lookup(
    postalCodeDigits: string,
    signal?: AbortSignal,
  ): Promise<PostalCodeAddress | null> {
    if (signal?.aborted) {
      return null;
    }
    const digits = postalCodeDigits.replace(/\D/g, '');
    if (!/^\d{8}$/.test(digits)) {
      return null;
    }
    return this.fixtures[digits] ?? null;
  }
}
