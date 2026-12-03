import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PIX_EXPIRATION_MS,
  type CreateOrderRequestInput,
} from '@minieshop/contracts/checkout/client';
import { FIXTURE_PRODUCTS_DETAIL } from '../../test/fixtures/catalogFixture';
import { ApiError, ContractViolationError } from '../http/errors';
import {
  MOCK_ORDERS_STORAGE_KEY,
  MOCK_ORDER_IDEMPOTENCY_STORAGE_KEY,
  MOCK_ORDER_SEQUENCE_STORAGE_KEY,
  MockCheckoutRepository,
} from './MockCheckoutRepository';

function buildPixRequest(
  overrides: Partial<CreateOrderRequestInput> = {},
): CreateOrderRequestInput {
  const product = FIXTURE_PRODUCTS_DETAIL[0];
  if (!product) {
    throw new Error('Missing fixture product');
  }
  return {
    currency: 'BRL',
    items: [{ productId: product.id, quantity: 1 }],
    shippingMethod: 'standard',
    promoCode: null,
    orderNote: 'Leave at reception',
    customer: {
      fullName: 'Ada Lovelace',
      email: 'ada@example.com',
      phone: '+5511999998888',
      document: { type: 'CPF', value: '52998224725' },
    },
    address: {
      country: 'BR',
      postalCode: '01001000',
      street: 'Praca da Se',
      number: '100',
      complement: null,
      neighborhood: 'Se',
      city: 'Sao Paulo',
      state: 'SP',
    },
    payment: { method: 'pix' },
    ...overrides,
  };
}

describe('MockCheckoutRepository', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it('creates a Pix order, masks CPF in sessionStorage, and reconciles 1h expiration to cancelled', async () => {
    let nowMs = Date.parse('2026-12-02T12:00:00.000Z');
    const repo = new MockCheckoutRepository({ now: () => nowMs });

    const created = await repo.createOrder(buildPixRequest(), {
      idempotencyKey: 'idem-pix-1',
    });

    expect(created.status).toBe('awaiting_payment');
    expect(created.customer.document.maskedValue).toBe('***.***.***-25');
    expect(created.payment.method).toBe('pix');
    if (created.payment.method === 'pix') {
      expect(created.payment.qrSvgData).toContain('<svg');
      expect(Date.parse(created.payment.expiresAt)).toBe(
        nowMs + PIX_EXPIRATION_MS,
      );
    }

    const rawStored = window.sessionStorage.getItem(MOCK_ORDERS_STORAGE_KEY) ?? '';
    expect(rawStored).toContain('***.***.***-25');
    expect(rawStored).not.toContain('52998224725');

    // Before 1h passes -> still awaiting_payment
    nowMs += PIX_EXPIRATION_MS - 1000;
    const beforeExpiry = await repo.getOrderById(created.orderId);
    expect(beforeExpiry?.status).toBe('awaiting_payment');

    // Past 1h -> reconciled to cancelled and persisted back to sessionStorage immediately
    nowMs += 2000;
    const afterExpiry = await repo.getOrderById(created.orderId);
    expect(afterExpiry?.status).toBe('cancelled');

    const storedAfterRead = JSON.parse(
      window.sessionStorage.getItem(MOCK_ORDERS_STORAGE_KEY) ?? '{}',
    ) as Record<string, { status?: string }>;
    expect(storedAfterRead[created.orderId]?.status).toBe('cancelled');

    const freshRepo = new MockCheckoutRepository({ now: () => nowMs });
    const reloaded = await freshRepo.getOrderById(created.orderId);
    expect(reloaded?.status).toBe('cancelled');
  });

  it('computes installment schedule for credit card orders and enforces idempotency for succeeded calls', async () => {
    const repo = new MockCheckoutRepository();
    const request = buildPixRequest({
      payment: {
        method: 'credit_card',
        brand: 'visa',
        last4: '1111',
        cardholderName: 'ADA LOVELACE',
        installments: 6,
      },
    });

    const first = await repo.createOrder(request, { idempotencyKey: 'idem-cc-1' });
    const duplicate = await repo.createOrder(request, {
      idempotencyKey: 'idem-cc-1',
    });

    expect(first.orderId).toBe(duplicate.orderId);
    expect(first.status).toBe('confirmed');
    expect(first.payment.method).toBe('credit_card');
    if (first.payment.method === 'credit_card') {
      expect(first.payment.installments).toBe(6);
      expect(first.payment.interestCents).toBeGreaterThan(0);
      expect(
        first.payment.firstInstallmentCents +
          first.payment.installmentCents * (first.payment.installments - 1),
      ).toBe(first.payment.totalCents);
    }

    const rawStored = window.sessionStorage.getItem(MOCK_ORDERS_STORAGE_KEY) ?? '';
    expect(rawStored).not.toContain('cvv');
    expect(rawStored).not.toContain('4111111111111111');
  });

  it('throws PAYMENT_DECLINED ApiError when simulateDecline is true and does not cache failed attempts', async () => {
    const repo = new MockCheckoutRepository();
    const declinedReq = buildPixRequest({
      payment: {
        method: 'credit_card',
        brand: 'visa',
        last4: '0002',
        cardholderName: 'ADA LOVELACE',
        installments: 1,
        simulateDecline: true,
      },
    });

    await expect(
      repo.createOrder(declinedReq, { idempotencyKey: 'idem-decline-1' }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof ApiError &&
        err.code === 'PAYMENT_DECLINED' &&
        err.status === 402,
    );

    const retryWithPix = await repo.createOrder(buildPixRequest(), {
      idempotencyKey: 'idem-decline-1',
    });
    expect(retryWithPix.payment.method).toBe('pix');
  });

  it('aborts cleanly when AbortSignal is aborted and throws ContractViolationError on drifted storage', async () => {
    const repo = new MockCheckoutRepository({ delayMs: 50 });
    const controller = new AbortController();
    controller.abort();

    await expect(
      repo.createOrder(buildPixRequest(), {
        idempotencyKey: 'idem-abort-1',
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({ name: 'AbortError' });

    window.sessionStorage.setItem(
      MOCK_ORDERS_STORAGE_KEY,
      JSON.stringify({
        'corrupted-id': { orderId: 'not-a-uuid' },
      }),
    );

    await expect(repo.getOrderById('corrupted-id')).rejects.toBeInstanceOf(
      ContractViolationError,
    );
  });

  it('generates distinct valid RFC 4122 v4 UUIDs when crypto.randomUUID is unavailable', async () => {
    const repo = new MockCheckoutRepository();
    const originalRandomUuid = globalThis.crypto.randomUUID;
    Object.defineProperty(globalThis.crypto, 'randomUUID', {
      value: undefined,
      configurable: true,
    });

    try {
      const orderA = await repo.createOrder(buildPixRequest(), {
        idempotencyKey: 'idem-fallback-a',
      });
      const orderB = await repo.createOrder(buildPixRequest(), {
        idempotencyKey: 'idem-fallback-b',
      });

      const uuidV4Regex =
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      expect(orderA.orderId).toMatch(uuidV4Regex);
      expect(orderB.orderId).toMatch(uuidV4Regex);
      expect(orderA.orderId).not.toBe(orderB.orderId);
    } finally {
      Object.defineProperty(globalThis.crypto, 'randomUUID', {
        value: originalRandomUuid,
        configurable: true,
      });
    }
  });

  it('throws 400 BAD_REQUEST ApiError when a provided cartSnapshot is missing a requested item', async () => {
    const repo = new MockCheckoutRepository();
    const productA = FIXTURE_PRODUCTS_DETAIL[0];
    const productB = FIXTURE_PRODUCTS_DETAIL[1];
    if (!productA || !productB) {
      throw new Error('Missing fixture products');
    }

    await expect(
      repo.createOrder(
        buildPixRequest({
          items: [
            { productId: productA.id, quantity: 1 },
            { productId: productB.id, quantity: 1 },
          ],
        }),
        {
          idempotencyKey: 'idem-missing-snapshot',
          cartSnapshot: {
            items: [
              {
                productId: productA.id,
                slug: productA.slug,
                categorySlug: productA.category.slug,
                name: productA.name,
                imageUrl: null,
                quantity: 1,
                unitPrice: productA.price,
              },
            ],
            subtotalCents: productA.price.amount,
            discountCents: 0,
            shippingCents: 0,
            promoCode: null,
          },
        },
      ),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof ApiError &&
        err.status === 400 &&
        err.code === 'BAD_REQUEST',
    );
  });

  it('rejects mismatched cartSnapshot quantities or subtotals with 400 BAD_REQUEST', async () => {
    const repo = new MockCheckoutRepository();
    const productA = FIXTURE_PRODUCTS_DETAIL[0];
    if (!productA) {
      throw new Error('Missing fixture product');
    }

    await expect(
      repo.createOrder(
        buildPixRequest({
          items: [{ productId: productA.id, quantity: 2 }],
        }),
        {
          idempotencyKey: 'idem-qty-mismatch',
          cartSnapshot: {
            items: [
              {
                productId: productA.id,
                slug: productA.slug,
                categorySlug: productA.category.slug,
                name: productA.name,
                imageUrl: null,
                quantity: 1,
                unitPrice: productA.price,
              },
            ],
            subtotalCents: productA.price.amount * 2,
            discountCents: 0,
            shippingCents: 0,
            promoCode: null,
          },
        },
      ),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof ApiError &&
        err.status === 400 &&
        err.code === 'BAD_REQUEST',
    );

    await expect(
      repo.createOrder(
        buildPixRequest({
          items: [{ productId: productA.id, quantity: 1 }],
        }),
        {
          idempotencyKey: 'idem-subtotal-mismatch',
          cartSnapshot: {
            items: [
              {
                productId: productA.id,
                slug: productA.slug,
                categorySlug: productA.category.slug,
                name: productA.name,
                imageUrl: null,
                quantity: 1,
                unitPrice: productA.price,
              },
            ],
            subtotalCents: productA.price.amount + 500,
            discountCents: 0,
            shippingCents: 0,
            promoCode: null,
          },
        },
      ),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof ApiError &&
        err.status === 400 &&
        err.code === 'BAD_REQUEST',
    );
  });

  it('rejects currency mismatches against catalog fallback without client FX and persists orderNumber sequence across reloads', async () => {
    const productA = FIXTURE_PRODUCTS_DETAIL[0];
    if (!productA) {
      throw new Error('Missing fixture product');
    }

    const repoWithCatalog = new MockCheckoutRepository({
      products: [productA],
    });
    await expect(
      repoWithCatalog.createOrder(
        buildPixRequest({
          currency: 'USD',
          items: [{ productId: productA.id, quantity: 1 }],
        }),
        { idempotencyKey: 'idem-currency-mismatch' },
      ),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof ApiError &&
        err.status === 400 &&
        err.code === 'BAD_REQUEST',
    );

    const first = await repoWithCatalog.createOrder(buildPixRequest(), {
      idempotencyKey: 'idem-seq-1',
    });
    const reloadedRepo = new MockCheckoutRepository({ products: [productA] });
    const second = await reloadedRepo.createOrder(buildPixRequest(), {
      idempotencyKey: 'idem-seq-2',
    });

    expect(first.orderNumber).not.toBe(second.orderNumber);
    expect(second.orderNumber.endsWith('-0002')).toBe(true);
    expect(
      window.sessionStorage.getItem(MOCK_ORDER_SEQUENCE_STORAGE_KEY),
    ).toBe('2');
  });

  it('tracks memory-only orders and skips sessionStorage idempotency writes when sessionStorage.setItem fails', async () => {
    const repo = new MockCheckoutRepository();
    const setItemSpy = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      });

    try {
      const order = await repo.createOrder(buildPixRequest(), {
        idempotencyKey: 'idem-memory-only',
      });

      expect(repo.isMemoryOnlyOrder(order.orderId)).toBe(true);
      expect(
        window.sessionStorage.getItem(MOCK_ORDER_IDEMPOTENCY_STORAGE_KEY),
      ).toBeNull();
      expect(await repo.getOrderById(order.orderId)).toEqual(order);
    } finally {
      setItemSpy.mockRestore();
    }
  });

  it('recovers orderNumber sequence from persisted orders even when sequence key persistence fails', async () => {
    const repo1 = new MockCheckoutRepository();
    const originalSetItem = Storage.prototype.setItem;
    const setItemSpy = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(function (
        this: Storage,
        key: string,
        value: string,
      ) {
        if (key === MOCK_ORDER_SEQUENCE_STORAGE_KEY) {
          throw new DOMException('Blocked', 'QuotaExceededError');
        }
        originalSetItem.call(this, key, value);
      });

    let firstOrderNumber = '';
    try {
      const first = await repo1.createOrder(buildPixRequest(), {
        idempotencyKey: 'idem-seq-fail-1',
      });
      firstOrderNumber = first.orderNumber;
      expect(firstOrderNumber.endsWith('-0001')).toBe(true);
      expect(
        window.sessionStorage.getItem(MOCK_ORDER_SEQUENCE_STORAGE_KEY),
      ).toBeNull();
    } finally {
      setItemSpy.mockRestore();
    }

    const repo2 = new MockCheckoutRepository();
    const second = await repo2.createOrder(buildPixRequest(), {
      idempotencyKey: 'idem-seq-fail-2',
    });
    expect(second.orderNumber).not.toBe(firstOrderNumber);
    expect(second.orderNumber.endsWith('-0002')).toBe(true);
  });
});
