import {
  PIX_EXPIRATION_MS,
  calculateInstallmentSchedule,
  clientOrderConfirmationDtoSchema,
  type CardBrand,
  type CreateOrderRequestInput,
  type OrderAddressDTO,
  type OrderConfirmationDTO,
  type OrderLineItemDTO,
  type OrderPaymentSummaryDTO,
  type OrderPricingSummaryDTO,
} from '@minieshop/contracts/checkout/client';
import type { ProductDetailDTO } from '@minieshop/contracts/catalog/client';
import type {
  CheckoutRepository,
  CreateOrderOptions,
  GetOrderByIdOptions,
} from '../../domain/repositories/CheckoutRepository';
import { PROMO_COUPONS, SHIPPING_OPTIONS } from '../../store/slices/cartConstants';
import { maskCpf } from '../../utils/checkoutMasks';
import { ApiError, ContractViolationError } from '../http/errors';

export const MOCK_ORDERS_STORAGE_KEY = 'minieshop:mock-orders';
export const MOCK_ORDER_IDEMPOTENCY_STORAGE_KEY =
  'minieshop:mock-order-idempotency';
export const MOCK_ORDER_SEQUENCE_STORAGE_KEY =
  'minieshop:mock-order-sequence';

export interface MockCheckoutRepositoryOptions {
  delayMs?: number;
  now?: () => number;
  storage?: Storage | null;
  products?: readonly ProductDetailDTO[];
}

function createAbortError(): DOMException {
  return new DOMException('The operation was aborted.', 'AbortError');
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(createAbortError());
  }
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise<void>((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timerId);
      reject(createAbortError());
    };
    const timerId = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function generateUuid(): string {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return globalThis.crypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.getRandomValues === 'function'
  ) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  // Set RFC 4122 version 4 and variant bits.
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;

  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function buildPixPayload(orderNumber: string, totalCents: number): string {
  const amountText = (totalCents / 100).toFixed(2);
  const checksum = hashSeed(`${orderNumber}:${amountText}`)
    .toString(16)
    .toUpperCase()
    .padStart(4, '0')
    .slice(0, 4);
  return `00020126580014br.gov.bcb.pix0122sim@minieshop.local520400005303986540${String(amountText.length).padStart(2, '0')}${amountText}5802BR5910MINIE SHOP6009SAO PAULO62150511${orderNumber}6304${checksum}`;
}

function isFinderCell(row: number, col: number): boolean {
  const inTopLeft = row < 7 && col < 7;
  const inTopRight = row < 7 && col >= 14;
  const inBottomLeft = row >= 14 && col < 7;

  const checkFinder = (r: number, c: number): boolean => {
    if (r === 0 || r === 6 || c === 0 || c === 6) {
      return true;
    }
    return r >= 2 && r <= 4 && c >= 2 && c <= 4;
  };

  if (inTopLeft) {
    return checkFinder(row, col);
  }
  if (inTopRight) {
    return checkFinder(row, col - 14);
  }
  if (inBottomLeft) {
    return checkFinder(row - 14, col);
  }
  return false;
}

function isFinderQuietZone(row: number, col: number): boolean {
  if (row === 7 && (col <= 7 || col >= 13)) {
    return true;
  }
  if (col === 7 && (row <= 7 || row >= 13)) {
    return true;
  }
  if (row === 13 && col <= 7) {
    return true;
  }
  if (col === 13 && row <= 7) {
    return true;
  }
  return false;
}

function buildDeterministicQrSvg(seedText: string): string {
  const size = 21;
  const seed = hashSeed(seedText);
  const rects: string[] = [];

  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      let filled = false;
      if (isFinderCell(row, col)) {
        filled = true;
      } else if (!isFinderQuietZone(row, col)) {
        const cellHash = hashSeed(`${seed}:${row}:${col}`);
        filled = (cellHash & 1) === 1;
      }

      if (filled) {
        rects.push(`<rect x="${col}" y="${row}" width="1" height="1"/>`);
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#ffffff"/><g fill="#111827">${rects.join('')}</g></svg>`;
}

function resolveDefaultStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function normalizePhoneToE164(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10 || digits.length === 11) {
    return `+55${digits}`;
  }
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
    return `+${digits}`;
  }
  return raw.trim();
}

/**
 * Frontend-first mock implementation of `CheckoutRepository` with:
 * - PCI-safe `sessionStorage` persistence (masked CPF only; zero raw CPF, PAN, or CVV)
 * - Per-`idempotencyKey` deduplication for succeeded attempts
 * - Deterministic `PAYMENT_DECLINED` simulation
 * - Automatic Pix 1h expiration reconciliation (`awaiting_payment` -> `cancelled`)
 * - Tolerant Zod boundary validation (`clientOrderConfirmationDtoSchema`)
 */
export class MockCheckoutRepository implements CheckoutRepository {
  private readonly delayMs: number;
  private readonly now: () => number;
  private readonly storage: Storage | null;
  private readonly productsById: Map<string, ProductDetailDTO>;
  private readonly memoryOrders = new Map<string, OrderConfirmationDTO>();
  private readonly memoryOnlyOrderIds = new Set<string>();
  private readonly memoryIdempotency = new Map<string, string>();
  private sequenceCounter = 0;

  constructor(options: MockCheckoutRepositoryOptions = {}) {
    this.delayMs = options.delayMs ?? 0;
    this.now = options.now ?? (() => Date.now());
    this.storage =
      options.storage === undefined ? resolveDefaultStorage() : options.storage;
    const products = options.products ?? [];
    this.productsById = new Map(
      products.map((product) => [product.id.toLowerCase(), product]),
    );
  }

  private readOrdersMap(): Record<string, unknown> {
    if (!this.storage) {
      return Object.fromEntries(this.memoryOrders.entries());
    }
    try {
      const raw = this.storage.getItem(MOCK_ORDERS_STORAGE_KEY);
      if (!raw) {
        return {};
      }
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        return {};
      }
      return parsed as Record<string, unknown>;
    } catch {
      return {};
    }
  }

  private writeOrderRecord(order: OrderConfirmationDTO): boolean {
    this.memoryOrders.set(order.orderId, order);
    if (!this.storage) {
      return false;
    }
    try {
      const current = this.readOrdersMap();
      current[order.orderId] = order;
      this.storage.setItem(MOCK_ORDERS_STORAGE_KEY, JSON.stringify(current));
      return true;
    } catch {
      return false;
    }
  }

  private extractMaxOrderSequence(dateStamp: string): number {
    const prefix = `MS-${dateStamp}-`;
    let maxSeq = 0;
    const inspectOrder = (rawOrder: unknown): void => {
      if (
        typeof rawOrder !== 'object' ||
        rawOrder === null ||
        Array.isArray(rawOrder)
      ) {
        return;
      }
      const orderNumber = (rawOrder as { orderNumber?: unknown }).orderNumber;
      if (typeof orderNumber !== 'string' || !orderNumber.startsWith(prefix)) {
        return;
      }
      const seqPart = Number(orderNumber.slice(prefix.length));
      if (Number.isInteger(seqPart) && seqPart > maxSeq) {
        maxSeq = seqPart;
      }
    };

    for (const order of Object.values(this.readOrdersMap())) {
      inspectOrder(order);
    }
    for (const order of this.memoryOrders.values()) {
      inspectOrder(order);
    }
    return maxSeq;
  }

  private nextOrderSequence(dateStamp: string): number {
    let persistedSeq = 0;
    if (this.storage) {
      try {
        const rawSeq = this.storage.getItem(MOCK_ORDER_SEQUENCE_STORAGE_KEY);
        const parsedSeq = rawSeq ? Number(rawSeq) : 0;
        if (Number.isInteger(parsedSeq) && parsedSeq > 0) {
          persistedSeq = parsedSeq;
        }
      } catch {
        persistedSeq = 0;
      }
    }

    const maxPersistedOrderSequence = this.extractMaxOrderSequence(dateStamp);
    const nextSeq =
      Math.max(this.sequenceCounter, persistedSeq, maxPersistedOrderSequence) +
      1;
    this.sequenceCounter = nextSeq;
    if (this.storage) {
      try {
        this.storage.setItem(MOCK_ORDER_SEQUENCE_STORAGE_KEY, String(nextSeq));
      } catch {
        // Ignore storage write errors gracefully; in-memory sequence advances cleanly.
      }
    }
    return nextSeq;
  }

  isMemoryOnlyOrder(orderId: string): boolean {
    return this.memoryOnlyOrderIds.has(orderId);
  }

  private readIdempotencyOrderId(idempotencyKey: string): string | null {
    const inMemory = this.memoryIdempotency.get(idempotencyKey);
    if (inMemory) {
      return inMemory;
    }
    if (!this.storage) {
      return null;
    }
    try {
      const raw = this.storage.getItem(MOCK_ORDER_IDEMPOTENCY_STORAGE_KEY);
      if (!raw) {
        return null;
      }
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        return null;
      }
      const entry = (parsed as Record<string, unknown>)[idempotencyKey];
      return typeof entry === 'string' ? entry : null;
    } catch {
      return null;
    }
  }

  private writeIdempotencyOrderId(
    idempotencyKey: string,
    orderId: string,
  ): void {
    this.memoryIdempotency.set(idempotencyKey, orderId);
    if (!this.storage) {
      return;
    }
    try {
      const raw = this.storage.getItem(MOCK_ORDER_IDEMPOTENCY_STORAGE_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : {};
      const map =
        typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
          ? (parsed as Record<string, unknown>)
          : {};
      map[idempotencyKey] = orderId;
      this.storage.setItem(
        MOCK_ORDER_IDEMPOTENCY_STORAGE_KEY,
        JSON.stringify(map),
      );
    } catch {
      // Ignore storage write errors gracefully.
    }
  }

  private reconcileOrderExpiration(
    order: OrderConfirmationDTO,
  ): OrderConfirmationDTO {
    if (
      order.status === 'awaiting_payment' &&
      order.payment.method === 'pix' &&
      this.now() > Date.parse(order.payment.expiresAt)
    ) {
      const reconciled: OrderConfirmationDTO = {
        ...order,
        status: 'cancelled',
      };
      this.writeOrderRecord(reconciled);
      return reconciled;
    }
    return order;
  }

  private buildLineItemsAndPricing(
    request: CreateOrderRequestInput,
    options: CreateOrderOptions,
  ): {
    items: OrderLineItemDTO[];
    baseTotalCents: number;
    pricingBase: Omit<OrderPricingSummaryDTO, 'installmentInterest' | 'total'>;
  } {
    const snapshot = options.cartSnapshot;
    const snapshotMap = new Map(
      (snapshot?.items ?? []).map((item) => [item.productId.toLowerCase(), item]),
    );

    const items: OrderLineItemDTO[] = request.items.map((reqItem) => {
      const snap = snapshotMap.get(reqItem.productId.toLowerCase());
      if (snap) {
        if (snap.quantity !== reqItem.quantity) {
          throw new ApiError({
            status: 400,
            code: 'BAD_REQUEST',
            message: `Cart snapshot quantity mismatch for product ${reqItem.productId}.`,
            requestId: `req-${generateUuid().slice(0, 8)}`,
          });
        }
        return {
          productId: reqItem.productId,
          slug: snap.slug,
          categorySlug: snap.categorySlug,
          name: snap.name,
          imageUrl: snap.imageUrl,
          quantity: reqItem.quantity,
          unitPrice: snap.unitPrice,
          lineTotal: {
            amount: snap.unitPrice.amount * reqItem.quantity,
            currency: snap.unitPrice.currency,
          },
        };
      }

      if (snapshot !== undefined) {
        throw new ApiError({
          status: 400,
          code: 'BAD_REQUEST',
          message: `Missing cart snapshot item for product ${reqItem.productId}.`,
          requestId: `req-${generateUuid().slice(0, 8)}`,
        });
      }

      const product = this.productsById.get(reqItem.productId.toLowerCase());
      if (product && product.price.currency !== request.currency) {
        throw new ApiError({
          status: 400,
          code: 'BAD_REQUEST',
          message: `Quoted cart snapshot is required for product ${reqItem.productId} in ${request.currency}.`,
          requestId: `req-${generateUuid().slice(0, 8)}`,
        });
      }
      const unitAmount = product ? product.price.amount : 10_000;
      return {
        productId: reqItem.productId,
        slug: product?.slug ?? `product-${reqItem.productId.slice(0, 8)}`,
        categorySlug: product?.category.slug ?? 'catalog',
        name: product?.name ?? 'Catalog Item',
        imageUrl: product?.images[0]?.variants[0]?.url ?? null,
        quantity: reqItem.quantity,
        unitPrice: {
          amount: unitAmount,
          currency: request.currency,
        },
        lineTotal: {
          amount: unitAmount * reqItem.quantity,
          currency: request.currency,
        },
      };
    });

    const itemsSubtotalCents = items.reduce(
      (sum, item) => sum + item.lineTotal.amount,
      0,
    );
    if (
      snapshot !== undefined &&
      snapshot.subtotalCents !== itemsSubtotalCents
    ) {
      throw new ApiError({
        status: 400,
        code: 'BAD_REQUEST',
        message: 'Cart snapshot subtotal does not match line-item totals.',
        requestId: `req-${generateUuid().slice(0, 8)}`,
      });
    }
    const subtotalCents = itemsSubtotalCents;

    const normalizedPromo = request.promoCode?.trim().toUpperCase() ?? null;
    const coupon =
      normalizedPromo && Object.hasOwn(PROMO_COUPONS, normalizedPromo)
        ? (PROMO_COUPONS[normalizedPromo] ?? null)
        : null;

    const discountCents =
      snapshot?.discountCents ??
      (coupon?.discountPercent
        ? Math.round((subtotalCents * coupon.discountPercent) / 100)
        : 0);

    const shippingOption = SHIPPING_OPTIONS.find(
      (option) => option.id === request.shippingMethod,
    );
    const shippingCents =
      snapshot?.shippingCents ??
      (coupon?.freeShipping ? 0 : (shippingOption?.basePriceCents ?? 0));

    const baseTotalCents = Math.max(
      0,
      subtotalCents - discountCents + shippingCents,
    );

    return {
      items,
      baseTotalCents,
      pricingBase: {
        subtotal: { amount: subtotalCents, currency: request.currency },
        discount: { amount: discountCents, currency: request.currency },
        shipping: { amount: shippingCents, currency: request.currency },
        promoCode: snapshot?.promoCode ?? (coupon ? coupon.code : null),
      },
    };
  }

  async createOrder(
    request: CreateOrderRequestInput,
    options: CreateOrderOptions,
  ): Promise<OrderConfirmationDTO> {
    await sleepWithAbort(this.delayMs, options.signal);

    if (options.signal?.aborted) {
      throw createAbortError();
    }

    const existingOrderId = this.readIdempotencyOrderId(options.idempotencyKey);
    if (existingOrderId) {
      const existing = await this.getOrderById(existingOrderId, {
        signal: options.signal,
      });
      if (existing) {
        return existing;
      }
    }

    if (
      request.payment.method === 'credit_card' &&
      request.payment.simulateDecline === true
    ) {
      throw new ApiError({
        status: 402,
        code: 'PAYMENT_DECLINED',
        message: 'Payment was declined by the card issuer.',
        requestId: `req-${generateUuid().slice(0, 8)}`,
      });
    }

    const { items, baseTotalCents, pricingBase } = this.buildLineItemsAndPricing(
      request,
      options,
    );

    const nowMs = this.now();
    const dateStamp = new Date(nowMs).toISOString().slice(0, 10).replace(/-/g, '');
    const orderSequence = this.nextOrderSequence(dateStamp);
    const orderId = generateUuid();
    const orderNumber = `MS-${dateStamp}-${String(orderSequence).padStart(4, '0')}`;

    let interestCents = 0;
    let totalCents = baseTotalCents;
    let paymentSummary: OrderPaymentSummaryDTO;

    if (request.payment.method === 'pix') {
      const pixCode = buildPixPayload(orderNumber, baseTotalCents);
      paymentSummary = {
        method: 'pix',
        pixCode,
        qrSvgData: buildDeterministicQrSvg(pixCode),
        expiresAt: new Date(nowMs + PIX_EXPIRATION_MS).toISOString(),
      };
    } else {
      const schedule = calculateInstallmentSchedule(baseTotalCents);
      const selectedTier =
        schedule[request.payment.installments - 1] ?? schedule[0];
      if (!selectedTier) {
        throw new Error('Failed to compute installment tier.');
      }
      interestCents = selectedTier.interestCents;
      totalCents = selectedTier.totalCents;

      const brand: CardBrand = request.payment.brand;
      paymentSummary = {
        method: 'credit_card',
        brand,
        last4: request.payment.last4,
        cardholderName: request.payment.cardholderName.trim(),
        installments: selectedTier.count,
        firstInstallmentCents: selectedTier.firstInstallmentCents,
        installmentCents: selectedTier.installmentCents,
        hasRemainder: selectedTier.hasRemainder,
        interestRatePercent: selectedTier.interestRatePercent,
        interestCents: selectedTier.interestCents,
        totalCents: selectedTier.totalCents,
      };
    }

    const address: OrderAddressDTO = {
      country: 'BR',
      postalCode: request.address.postalCode.replace(/\D/g, ''),
      street: request.address.street.trim(),
      number: request.address.number.trim(),
      complement: request.address.complement?.trim() || null,
      neighborhood: request.address.neighborhood.trim(),
      city: request.address.city.trim(),
      state: (typeof request.address.state === 'string'
        ? request.address.state.trim().toUpperCase()
        : '') as OrderAddressDTO['state'],
    };

    const candidateOrder: OrderConfirmationDTO = {
      orderId,
      orderNumber,
      status:
        request.payment.method === 'pix' ? 'awaiting_payment' : 'confirmed',
      createdAt: new Date(nowMs).toISOString(),
      currency: request.currency,
      shippingMethod: request.shippingMethod,
      orderNote: request.orderNote?.trim() || null,
      customer: {
        fullName: request.customer.fullName.trim(),
        email: request.customer.email.trim(),
        phone: normalizePhoneToE164(request.customer.phone),
        document: {
          type: request.customer.document.type,
          maskedValue: maskCpf(request.customer.document.value),
        },
      },
      address,
      items,
      pricing: {
        ...pricingBase,
        installmentInterest: {
          amount: interestCents,
          currency: request.currency,
        },
        total: {
          amount: totalCents,
          currency: request.currency,
        },
      },
      payment: paymentSummary,
    };

    const parsed = clientOrderConfirmationDtoSchema.safeParse(candidateOrder);
    if (!parsed.success) {
      throw new ContractViolationError(
        'POST /orders (mock)',
        parsed.error.issues,
      );
    }

    const persistedToStorage = this.writeOrderRecord(parsed.data);
    if (persistedToStorage) {
      this.writeIdempotencyOrderId(options.idempotencyKey, parsed.data.orderId);
    } else {
      this.memoryOnlyOrderIds.add(parsed.data.orderId);
      this.memoryIdempotency.set(options.idempotencyKey, parsed.data.orderId);
    }
    return parsed.data;
  }

  async getOrderById(
    orderId: string,
    options: GetOrderByIdOptions = {},
  ): Promise<OrderConfirmationDTO | null> {
    await sleepWithAbort(this.delayMs, options.signal);

    if (options.signal?.aborted) {
      throw createAbortError();
    }

    const ordersMap = this.readOrdersMap();
    const rawOrder = Object.hasOwn(ordersMap, orderId)
      ? ordersMap[orderId]
      : this.memoryOrders.get(orderId);

    if (rawOrder === undefined || rawOrder === null) {
      return null;
    }

    const parsed = clientOrderConfirmationDtoSchema.safeParse(rawOrder);
    if (!parsed.success) {
      throw new ContractViolationError(
        `GET /orders/${orderId} (mock)`,
        parsed.error.issues,
      );
    }

    return this.reconcileOrderExpiration(parsed.data);
  }
}
