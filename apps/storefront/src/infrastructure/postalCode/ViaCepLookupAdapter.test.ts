import { afterEach, describe, expect, it, vi } from 'vitest';
import { VIACEP_TIMEOUT_MS, ViaCepLookupAdapter } from './ViaCepLookupAdapter';

describe('ViaCepLookupAdapter', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('maps a valid ViaCEP response and strips extra fields', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          cep: '01001-000',
          logradouro: 'Praca da Se',
          complemento: 'lado impar',
          bairro: 'Se',
          localidade: 'Sao Paulo',
          uf: 'sp',
          ibge: '3550308',
        }),
        { status: 200 },
      ),
    );

    const adapter = new ViaCepLookupAdapter({ fetchImpl: fetchMock });
    const result = await adapter.lookup('01001-000');

    expect(fetchMock).toHaveBeenCalledWith(
      'https://viacep.com.br/ws/01001000/json/',
      expect.objectContaining({ method: 'GET' }),
    );
    expect(result).toEqual({
      postalCode: '01001000',
      street: 'Praca da Se',
      neighborhood: 'Se',
      city: 'Sao Paulo',
      state: 'SP',
    });
  });

  it('returns null silently on { erro: true }, non-200 HTTP, network error, or malformed JSON', async () => {
    const erroAdapter = new ViaCepLookupAdapter({
      fetchImpl: vi.fn<typeof fetch>().mockResolvedValue(
        new Response(JSON.stringify({ erro: true }), { status: 200 }),
      ),
    });
    expect(await erroAdapter.lookup('99999999')).toBeNull();

    const httpErrorAdapter = new ViaCepLookupAdapter({
      fetchImpl: vi.fn<typeof fetch>().mockResolvedValue(
        new Response('Server Error', { status: 500 }),
      ),
    });
    expect(await httpErrorAdapter.lookup('01001000')).toBeNull();

    const networkErrorAdapter = new ViaCepLookupAdapter({
      fetchImpl: vi
        .fn<typeof fetch>()
        .mockRejectedValue(new TypeError('Failed to fetch')),
    });
    expect(await networkErrorAdapter.lookup('01001000')).toBeNull();

    const malformedAdapter = new ViaCepLookupAdapter({
      fetchImpl: vi.fn<typeof fetch>().mockResolvedValue(
        new Response(JSON.stringify({ unexpected: 123 }), { status: 200 }),
      ),
    });
    expect(await malformedAdapter.lookup('01001000')).toBeNull();
  });

  it('aborts after 2500ms timeout and returns null silently', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn<typeof fetch>((_input, init) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener(
          'abort',
          () => reject(new DOMException('Aborted', 'AbortError')),
          { once: true },
        );
      });
    });

    const adapter = new ViaCepLookupAdapter({ fetchImpl: fetchMock });
    const pending = adapter.lookup('01001000');

    await vi.advanceTimersByTimeAsync(VIACEP_TIMEOUT_MS + 10);
    await expect(pending).resolves.toBeNull();
  });

  it('cancels cleanly when the caller AbortSignal aborts', async () => {
    const callerController = new AbortController();
    const fetchMock = vi.fn<typeof fetch>((_input, init) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener(
          'abort',
          () => reject(new DOMException('Aborted', 'AbortError')),
          { once: true },
        );
      });
    });

    const adapter = new ViaCepLookupAdapter({ fetchImpl: fetchMock });
    const pending = adapter.lookup('01001000', callerController.signal);
    callerController.abort();

    await expect(pending).resolves.toBeNull();
  });
});
