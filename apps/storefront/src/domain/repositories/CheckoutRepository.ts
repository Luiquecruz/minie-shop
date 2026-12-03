import type {
  CreateOrderRequestInput,
  MoneyDTO,
  OrderConfirmationDTO,
} from '@minieshop/contracts/checkout/client';

/**
 * Line-item display and pricing snapshot captured from the quoted cart at submit time.
 */
export interface CheckoutCartSnapshotItem {
  productId: string;
  slug: string;
  categorySlug: string;
  name: string;
  imageUrl: string | null;
  quantity: number;
  unitPrice: MoneyDTO;
}

/**
 * Authoritative cart pricing snapshot forwarded to mock/offline repositories
 * so order confirmation totals match server-quoted cart figures without client FX math.
 */
export interface CheckoutCartSnapshot {
  items: readonly CheckoutCartSnapshotItem[];
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  promoCode: string | null;
}

export interface CreateOrderOptions {
  idempotencyKey: string;
  signal?: AbortSignal;
  cartSnapshot?: CheckoutCartSnapshot;
}

export interface GetOrderByIdOptions {
  signal?: AbortSignal;
}

/**
 * Framework-free domain port for checkout order placement and confirmation retrieval.
 */
export interface CheckoutRepository {
  createOrder(
    request: CreateOrderRequestInput,
    options: CreateOrderOptions,
  ): Promise<OrderConfirmationDTO>;
  getOrderById(
    orderId: string,
    options?: GetOrderByIdOptions,
  ): Promise<OrderConfirmationDTO | null>;
  isMemoryOnlyOrder?(orderId: string): boolean;
}
