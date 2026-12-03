import {
  BRAZIL_UFS,
  clientViaCepResponseSchema,
} from '@minieshop/contracts/checkout/client';
import type {
  PostalCodeAddress,
  PostalCodeLookupPort,
} from '../../domain/repositories/PostalCodeLookupPort';

export const VIACEP_TIMEOUT_MS = 2500;

export interface ViaCepLookupAdapterOptions {
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

const VALID_UFS = new Set<string>(BRAZIL_UFS);

/**
 * Brazilian CEP lookup adapter backed by ViaCEP with:
 * - Strict 2500ms timeout chained with optional caller `AbortSignal`
 * - Tolerant Zod `.safeParse()` boundary validation
 * - Silent fallback to `null` on timeout, abort, HTTP error, `{ erro: true }`, or malformed payloads
 */
export class ViaCepLookupAdapter implements PostalCodeLookupPort {
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: ViaCepLookupAdapterOptions = {}) {
    this.timeoutMs = options.timeoutMs ?? VIACEP_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
  }

  async lookup(
    postalCodeDigits: string,
    signal?: AbortSignal,
  ): Promise<PostalCodeAddress | null> {
    const digits = postalCodeDigits.replace(/\D/g, '');
    if (!/^\d{8}$/.test(digits) || signal?.aborted) {
      return null;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, this.timeoutMs);

    const handleCallerAbort = () => {
      controller.abort();
    };
    signal?.addEventListener('abort', handleCallerAbort, { once: true });

    try {
      const response = await this.fetchImpl(
        `https://viacep.com.br/ws/${digits}/json/`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        },
      );

      if (!response.ok) {
        return null;
      }

      const payload: unknown = await response.json();
      const parsed = clientViaCepResponseSchema.safeParse(payload);
      if (!parsed.success) {
        return null;
      }

      if (parsed.data.erro === true || parsed.data.erro === 'true') {
        return null;
      }

      const rawUf = (parsed.data.uf ?? '').trim().toUpperCase();
      const state = VALID_UFS.has(rawUf) ? rawUf : '';
      const street = (parsed.data.logradouro ?? '').trim();
      const neighborhood = (parsed.data.bairro ?? '').trim();
      const city = (parsed.data.localidade ?? '').trim();

      if (!street && !neighborhood && !city && !state) {
        return null;
      }

      return {
        postalCode: digits,
        street,
        neighborhood,
        city,
        state,
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timeoutId);
      signal?.removeEventListener('abort', handleCallerAbort);
    }
  }
}
