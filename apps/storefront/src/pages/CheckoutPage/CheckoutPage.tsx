import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import {
  calculateInstallmentSchedule,
  checkoutFormSchema,
  detectCardBrand,
  type CheckoutErrorCode,
  type CheckoutFormInput,
  type PaymentMethod,
} from '@minieshop/contracts/checkout/client';
import { Alert } from '@luiquecruz/ui/alert';
import { Badge } from '@luiquecruz/ui/badge';
import { Button } from '@luiquecruz/ui/button';
import * as Card from '@luiquecruz/ui/card';
import { Container } from '@luiquecruz/ui/container';
import { isNotFoundError, isPaymentDeclinedError } from '../../domain/errors';
import {
  useCartActions,
  useCartHasItems,
  useCartItems,
  useCartSummaryState,
} from '../../hooks/useCart';
import { useCartQuoteSync } from '../../hooks/useCartQuoteSync';
import {
  useCheckoutServices,
  useCreateOrderMutation,
  useMidFlightCartReconciliation,
  usePostalCodeLookup,
  type SanitizedCreateOrderVariables,
} from '../../hooks/useCheckout';
import { useCurrency } from '../../hooks/useCurrency';
import { useI18n, type MessageKey } from '../../i18n';
import { maskCpf } from '../../utils/checkoutMasks';
import {
  CheckoutDeliverySection,
  type CheckoutAddressFieldPath,
  type CheckoutAddressValues,
} from './CheckoutDeliverySection';
import {
  CheckoutErrorSummary,
  type CheckoutErrorSummaryItem,
} from './CheckoutErrorSummary';
import {
  CheckoutIdentificationSection,
  type CheckoutIdentificationValues,
} from './CheckoutIdentificationSection';
import { CheckoutOrderSummary } from './CheckoutOrderSummary';
import {
  CheckoutPaymentSection,
  type CheckoutCardDraft,
  type CheckoutPaymentFieldPath,
} from './CheckoutPaymentSection';

type CheckoutFieldPath =
  | 'customer.fullName'
  | 'customer.email'
  | 'customer.phone'
  | 'customer.document.value'
  | CheckoutAddressFieldPath
  | CheckoutPaymentFieldPath;

type AutofillAddressField = 'street' | 'neighborhood' | 'city' | 'state';

const FIELD_ORDER: readonly CheckoutFieldPath[] = [
  'customer.fullName',
  'customer.email',
  'customer.phone',
  'customer.document.value',
  'address.postalCode',
  'address.street',
  'address.number',
  'address.complement',
  'address.neighborhood',
  'address.city',
  'address.state',
  'payment.cardNumber',
  'payment.cardholderName',
  'payment.expiry',
  'payment.cvv',
  'payment.installments',
];

const FIELD_LABEL_KEYS: Record<CheckoutFieldPath, MessageKey> = {
  'customer.fullName': 'checkout.fullNameLabel',
  'customer.email': 'checkout.emailLabel',
  'customer.phone': 'checkout.phoneLabel',
  'customer.document.value': 'checkout.cpfLabel',
  'address.postalCode': 'checkout.postalCodeLabel',
  'address.street': 'checkout.streetLabel',
  'address.number': 'checkout.numberLabel',
  'address.complement': 'checkout.complementLabel',
  'address.neighborhood': 'checkout.neighborhoodLabel',
  'address.city': 'checkout.cityLabel',
  'address.state': 'checkout.stateLabel',
  'payment.cardNumber': 'checkout.cardNumberLabel',
  'payment.cardholderName': 'checkout.cardholderLabel',
  'payment.expiry': 'checkout.expiryLabel',
  'payment.cvv': 'checkout.cvvLabel',
  'payment.installments': 'checkout.installmentsLabel',
};

function createIdempotencyKey(): string {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return globalThis.crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function buildCheckoutFormInput(
  identification: CheckoutIdentificationValues,
  address: CheckoutAddressValues,
  paymentMethod: PaymentMethod,
  cardDraft: CheckoutCardDraft,
): CheckoutFormInput {
  return {
    customer: {
      fullName: identification.fullName,
      email: identification.email,
      phone: identification.phone,
      document: {
        type: 'CPF',
        value: identification.cpf,
      },
    },
    address: {
      country: 'BR',
      postalCode: address.postalCode,
      street: address.street,
      number: address.number,
      complement: address.complement || null,
      neighborhood: address.neighborhood,
      city: address.city,
      state: address.state,
    },
    payment:
      paymentMethod === 'pix'
        ? { method: 'pix' }
        : {
            method: 'credit_card',
            cardNumber: cardDraft.cardNumber,
            cardholderName: cardDraft.cardholderName,
            expiry: cardDraft.expiry,
            cvv: cardDraft.cvv,
            installments: cardDraft.installments,
          },
  };
}

function extractLeafErrors(
  input: CheckoutFormInput,
): Partial<Record<CheckoutFieldPath, CheckoutErrorCode>> {
  const result = checkoutFormSchema.safeParse(input);
  if (result.success) {
    return {};
  }

  const errors: Partial<Record<CheckoutFieldPath, CheckoutErrorCode>> = {};
  for (const issue of result.error.issues) {
    const path = issue.path.join('.') as CheckoutFieldPath;
    if (!Object.hasOwn(errors, path)) {
      errors[path] = issue.message as CheckoutErrorCode;
    }
  }
  return errors;
}

/**
 * Single-page 3-section Checkout Page (`/checkout`) with guest-first UX,
 * canonical Zod 4 validation, accessible Error Summary, CEP auto-fill with
 * pending-edit protection, Pix & installment credit card payment, and
 * PCI-safe mid-flight cart reconciliation.
 */
export function CheckoutPage() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const { currentCurrency } = useCurrency();
  const { regionCapabilities } = useCheckoutServices();

  const hasItems = useCartHasItems();
  const cartItems = useCartItems();
  const cartActions = useCartActions();
  const {
    subtotal,
    discountAmount,
    shippingCost,
    total,
    appliedCoupon,
    shippingMethod,
    orderNote,
  } = useCartSummaryState();

  const {
    isQuoting,
    hasCurrencyMismatch,
    isTotalsLoading,
    quoteError,
    retryQuote,
  } = useCartQuoteSync(hasItems);

  const createOrder = useCreateOrderMutation();
  const { beginFlight, cancelFlight, reconcileAfterSuccess } =
    useMidFlightCartReconciliation(cartItems, cartActions);

  const [identification, setIdentification] =
    useState<CheckoutIdentificationValues>({
      fullName: '',
      email: '',
      phone: '',
      cpf: '',
    });

  const [address, setAddress] = useState<CheckoutAddressValues>({
    postalCode: '',
    street: '',
    number: '',
    complement: '',
    neighborhood: '',
    city: '',
    state: '',
  });

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    regionCapabilities.enabledPaymentMethods[0] ?? 'pix',
  );

  const [cardDraft, setCardDraft] = useState<CheckoutCardDraft>({
    cardNumber: '',
    cardholderName: '',
    expiry: '',
    cvv: '',
    installments: 1,
  });

  const [errorCodesByPath, setErrorCodesByPath] = useState<
    Partial<Record<CheckoutFieldPath, CheckoutErrorCode>>
  >({});
  const [showErrorSummary, setShowErrorSummary] = useState(false);
  const [politeStatusMessage, setPoliteStatusMessage] = useState<string | null>(
    null,
  );
  const [politeBlurErrorCode, setPoliteBlurErrorCode] =
    useState<CheckoutErrorCode | null>(null);
  const [isPaymentDeclined, setIsPaymentDeclined] = useState(false);
  const [isSubmittingFlow, setIsSubmittingFlow] = useState(false);
  const [submitErrorMessage, setSubmitErrorMessage] = useState<string | null>(
    null,
  );

  const idempotencyKeyRef = useRef<string>(createIdempotencyKey());
  const isSubmittingFlowRef = useRef(false);
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);
  const errorSummaryRef = useRef<HTMLDivElement | null>(null);
  const fieldRefs = useRef<
    Partial<Record<string, HTMLInputElement | HTMLSelectElement | null>>
  >({});
  const userEditedAddressFieldsRef = useRef<Set<AutofillAddressField>>(
    new Set(),
  );
  const lastAutoFilledFieldsRef = useRef<Set<AutofillAddressField>>(new Set());
  const lastAppliedLookupRef = useRef<string | null>(null);

  const resetIdempotencyKey = useCallback(() => {
    idempotencyKeyRef.current = createIdempotencyKey();
  }, []);

  const postalLookup = usePostalCodeLookup(
    address.postalCode,
    hasItems && regionCapabilities.postalCodeLookupEnabled,
  );

  // Reset attempt idempotency key if cart items or shipping/promo change while on checkout.
  const cartFingerprint = useMemo(
    () =>
      `${currentCurrency}|${shippingMethod}|${appliedCoupon?.code ?? ''}|${cartItems
        .map((item) => `${item.id}:${item.quantity}`)
        .join(',')}`,
    [currentCurrency, shippingMethod, appliedCoupon?.code, cartItems],
  );
  const prevFingerprintRef = useRef(cartFingerprint);
  useEffect(() => {
    if (prevFingerprintRef.current !== cartFingerprint) {
      prevFingerprintRef.current = cartFingerprint;
      resetIdempotencyKey();
    }
  }, [cartFingerprint, resetIdempotencyKey]);

  // Populate unchanged address fields when CEP lookup resolves, guarding against stale CEP results
  // and respecting pending-edit protection.
  useEffect(() => {
    const resolved = postalLookup.address;
    const currentCepDigits = address.postalCode.replace(/\D/g, '');
    if (!resolved || postalLookup.queriedPostalCode !== currentCepDigits) {
      return;
    }
    if (
      resolved.postalCode &&
      resolved.postalCode.replace(/\D/g, '') !== currentCepDigits
    ) {
      return;
    }

    const signature = `${resolved.postalCode}|${resolved.street}|${resolved.neighborhood}|${resolved.city}|${resolved.state}`;
    if (lastAppliedLookupRef.current === signature) {
      return;
    }
    lastAppliedLookupRef.current = signature;

    const dirtyFields = userEditedAddressFieldsRef.current;
    const shouldPopulateStreet =
      !dirtyFields.has('street') && Boolean(resolved.street);
    const shouldPopulateNeighborhood =
      !dirtyFields.has('neighborhood') && Boolean(resolved.neighborhood);
    const shouldPopulateCity =
      !dirtyFields.has('city') && Boolean(resolved.city);
    const shouldPopulateState =
      !dirtyFields.has('state') && Boolean(resolved.state);
    const didPopulateAnyField =
      shouldPopulateStreet ||
      shouldPopulateNeighborhood ||
      shouldPopulateCity ||
      shouldPopulateState;

    if (!didPopulateAnyField) {
      return;
    }

    setAddress((prev) => ({
      ...prev,
      ...(shouldPopulateStreet ? { street: resolved.street } : {}),
      ...(shouldPopulateNeighborhood
        ? { neighborhood: resolved.neighborhood }
        : {}),
      ...(shouldPopulateCity ? { city: resolved.city } : {}),
      ...(shouldPopulateState ? { state: resolved.state } : {}),
    }));

    if (shouldPopulateStreet) lastAutoFilledFieldsRef.current.add('street');
    if (shouldPopulateNeighborhood) {
      lastAutoFilledFieldsRef.current.add('neighborhood');
    }
    if (shouldPopulateCity) lastAutoFilledFieldsRef.current.add('city');
    if (shouldPopulateState) lastAutoFilledFieldsRef.current.add('state');

    setErrorCodesByPath((prev) => {
      const next = { ...prev };
      if (shouldPopulateStreet) delete next['address.street'];
      if (shouldPopulateNeighborhood) delete next['address.neighborhood'];
      if (shouldPopulateCity) delete next['address.city'];
      if (shouldPopulateState) delete next['address.state'];
      return next;
    });
    setPoliteBlurErrorCode(null);
    setPoliteStatusMessage(t('checkout.postalCodeAutofilled'));
  }, [
    postalLookup.address,
    postalLookup.queriedPostalCode,
    address.postalCode,
    t,
  ]);

  const installmentSchedule = useMemo(
    () => calculateInstallmentSchedule(total),
    [total],
  );

  const selectedInstallment = useMemo(
    () =>
      paymentMethod === 'credit_card'
        ? (installmentSchedule[cardDraft.installments - 1] ??
          installmentSchedule[0])
        : undefined,
    [paymentMethod, installmentSchedule, cardDraft.installments],
  );

  const installmentInterestCents =
    paymentMethod === 'credit_card'
      ? (selectedInstallment?.interestCents ?? 0)
      : 0;
  const grandTotalCents = total + installmentInterestCents;

  const registerFieldRef = useCallback(
    (path: string) =>
      (el: HTMLInputElement | HTMLSelectElement | null): void => {
        fieldRefs.current[path] = el;
      },
    [],
  );

  const getError = useCallback(
    (path: string): string | undefined => {
      const code = errorCodesByPath[path as CheckoutFieldPath];
      return code ? t(code) : undefined;
    },
    [errorCodesByPath, t],
  );

  const revalidateIfInError = useCallback(
    (
      path: CheckoutFieldPath,
      nextIdentification: CheckoutIdentificationValues,
      nextAddress: CheckoutAddressValues,
      nextMethod: PaymentMethod,
      nextCard: CheckoutCardDraft,
    ) => {
      const shouldCheckCvvToo =
        path === 'payment.cardNumber' &&
        Boolean(errorCodesByPath['payment.cvv']);

      if (!errorCodesByPath[path] && !shouldCheckCvvToo) {
        return;
      }

      const freshErrors = extractLeafErrors(
        buildCheckoutFormInput(
          nextIdentification,
          nextAddress,
          nextMethod,
          nextCard,
        ),
      );

      setErrorCodesByPath((prev) => {
        const next = { ...prev };
        if (prev[path]) {
          if (freshErrors[path]) {
            next[path] = freshErrors[path];
          } else {
            delete next[path];
          }
        }
        if (shouldCheckCvvToo) {
          if (freshErrors['payment.cvv']) {
            next['payment.cvv'] = freshErrors['payment.cvv'];
          } else {
            delete next['payment.cvv'];
          }
        }
        return next;
      });
    },
    [errorCodesByPath],
  );

  const handleFieldBlur = useCallback(
    (path: CheckoutFieldPath) => {
      const freshErrors = extractLeafErrors(
        buildCheckoutFormInput(
          identification,
          address,
          paymentMethod,
          cardDraft,
        ),
      );
      const nextCode = freshErrors[path];
      setErrorCodesByPath((prev) => {
        const next = { ...prev };
        if (nextCode) {
          next[path] = nextCode;
        } else {
          delete next[path];
        }
        return next;
      });
      if (nextCode) {
        setPoliteStatusMessage(null);
        setPoliteBlurErrorCode(nextCode);
      } else {
        setPoliteBlurErrorCode(null);
      }
    },
    [identification, address, paymentMethod, cardDraft],
  );

  const handleIdentificationChange = useCallback(
    (
      path:
        | 'customer.fullName'
        | 'customer.email'
        | 'customer.phone'
        | 'customer.document.value',
      value: string,
    ) => {
      const nextIdentification = { ...identification };
      if (path === 'customer.fullName') nextIdentification.fullName = value;
      else if (path === 'customer.email') nextIdentification.email = value;
      else if (path === 'customer.phone') nextIdentification.phone = value;
      else nextIdentification.cpf = value;

      setIdentification(nextIdentification);
      setPoliteBlurErrorCode(null);
      resetIdempotencyKey();
      revalidateIfInError(
        path,
        nextIdentification,
        address,
        paymentMethod,
        cardDraft,
      );
    },
    [
      identification,
      address,
      paymentMethod,
      cardDraft,
      resetIdempotencyKey,
      revalidateIfInError,
    ],
  );

  const handleAddressChange = useCallback(
    (path: CheckoutAddressFieldPath, value: string) => {
      const nextAddress = { ...address };
      if (path === 'address.postalCode') {
        const prevDigits = address.postalCode.replace(/\D/g, '');
        const nextDigits = value.replace(/\D/g, '');
        nextAddress.postalCode = value;

        if (nextDigits !== prevDigits) {
          lastAppliedLookupRef.current = null;
          const autoFilledFields = lastAutoFilledFieldsRef.current;
          const clearedPaths: CheckoutAddressFieldPath[] = [];

          for (const field of ['street', 'neighborhood', 'city', 'state'] as const) {
            if (autoFilledFields.has(field)) {
              nextAddress[field] = '';
              autoFilledFields.delete(field);
              clearedPaths.push(`address.${field}`);
            }
          }

          if (clearedPaths.length > 0) {
            setErrorCodesByPath((prev) => {
              const next = { ...prev };
              for (const clearedPath of clearedPaths) {
                delete next[clearedPath];
              }
              return next;
            });
          }

          // Scope manual-edit protection to the active CEP: keep only fields that
          // currently hold non-empty manually-entered values.
          const scopedDirty = new Set<AutofillAddressField>();
          for (const field of ['street', 'neighborhood', 'city', 'state'] as const) {
            if (nextAddress[field].trim().length > 0) {
              scopedDirty.add(field);
            }
          }
          userEditedAddressFieldsRef.current = scopedDirty;
        }
      } else if (path === 'address.street') {
        userEditedAddressFieldsRef.current.add('street');
        lastAutoFilledFieldsRef.current.delete('street');
        nextAddress.street = value;
      } else if (path === 'address.number') {
        nextAddress.number = value;
      } else if (path === 'address.complement') {
        nextAddress.complement = value;
      } else if (path === 'address.neighborhood') {
        userEditedAddressFieldsRef.current.add('neighborhood');
        lastAutoFilledFieldsRef.current.delete('neighborhood');
        nextAddress.neighborhood = value;
      } else if (path === 'address.city') {
        userEditedAddressFieldsRef.current.add('city');
        lastAutoFilledFieldsRef.current.delete('city');
        nextAddress.city = value;
      } else {
        userEditedAddressFieldsRef.current.add('state');
        lastAutoFilledFieldsRef.current.delete('state');
        nextAddress.state = value;
      }

      setAddress(nextAddress);
      setPoliteBlurErrorCode(null);
      resetIdempotencyKey();
      revalidateIfInError(
        path,
        identification,
        nextAddress,
        paymentMethod,
        cardDraft,
      );
    },
    [
      identification,
      address,
      paymentMethod,
      cardDraft,
      resetIdempotencyKey,
      revalidateIfInError,
    ],
  );

  const handleCardFieldChange = useCallback(
    (path: CheckoutPaymentFieldPath, value: string | number) => {
      const nextCard = { ...cardDraft };
      if (path === 'payment.cardNumber' && typeof value === 'string') {
        nextCard.cardNumber = value;
      } else if (
        path === 'payment.cardholderName' &&
        typeof value === 'string'
      ) {
        nextCard.cardholderName = value;
      } else if (path === 'payment.expiry' && typeof value === 'string') {
        nextCard.expiry = value;
      } else if (path === 'payment.cvv' && typeof value === 'string') {
        nextCard.cvv = value;
      } else if (
        path === 'payment.installments' &&
        typeof value === 'number'
      ) {
        nextCard.installments = value;
      }

      setCardDraft(nextCard);
      setIsPaymentDeclined(false);
      setSubmitErrorMessage(null);
      setPoliteBlurErrorCode(null);
      resetIdempotencyKey();
      revalidateIfInError(
        path,
        identification,
        address,
        paymentMethod,
        nextCard,
      );
    },
    [
      identification,
      address,
      paymentMethod,
      cardDraft,
      resetIdempotencyKey,
      revalidateIfInError,
    ],
  );

  const handlePaymentMethodChange = useCallback(
    (nextMethod: PaymentMethod) => {
      setPaymentMethod(nextMethod);
      setIsPaymentDeclined(false);
      setSubmitErrorMessage(null);
      setPoliteBlurErrorCode(null);
      resetIdempotencyKey();

      if (nextMethod === 'pix') {
        setErrorCodesByPath((prev) => {
          const next = { ...prev };
          delete next['payment.cardNumber'];
          delete next['payment.cardholderName'];
          delete next['payment.expiry'];
          delete next['payment.cvv'];
          delete next['payment.installments'];
          return next;
        });
      }
    },
    [resetIdempotencyKey],
  );

  const handleSwitchToPix = useCallback(() => {
    if (!regionCapabilities.enabledPaymentMethods.includes('pix')) {
      return;
    }
    handlePaymentMethodChange('pix');
  }, [handlePaymentMethodChange, regionCapabilities.enabledPaymentMethods]);

  const summaryItems = useMemo<CheckoutErrorSummaryItem[]>(() => {
    if (!showErrorSummary) {
      return [];
    }
    const items: CheckoutErrorSummaryItem[] = [];
    for (const path of FIELD_ORDER) {
      const code = errorCodesByPath[path];
      if (!code) {
        continue;
      }
      items.push({
        path,
        fieldLabel: t(FIELD_LABEL_KEYS[path]),
        message: t(code),
      });
    }
    return items;
  }, [showErrorSummary, errorCodesByPath, t]);

  const handleSelectSummaryField = useCallback((path: string) => {
    fieldRefs.current[path]?.focus();
  }, []);

  const supportsCpf = regionCapabilities.supportedDocumentTypes.includes('CPF');
  const isSelectedPaymentMethodSupported =
    regionCapabilities.enabledPaymentMethods.includes(paymentMethod);
  const hasCompleteManualAddress =
    address.street.trim().length > 0 &&
    address.number.trim().length > 0 &&
    address.neighborhood.trim().length > 0 &&
    address.city.trim().length > 0 &&
    address.state.trim().length === 2;
  const isPostalLookupBlocking =
    postalLookup.isFetching && !hasCompleteManualAddress;
  const isQuoteBlocked =
    isQuoting || isTotalsLoading || hasCurrencyMismatch || quoteError !== null;
  const isSubmitDisabled =
    !supportsCpf ||
    !isSelectedPaymentMethodSupported ||
    isQuoteBlocked ||
    isSubmittingFlow ||
    createOrder.isPending ||
    isPostalLookupBlocking;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmittingFlowRef.current || isSubmitDisabled) {
      return;
    }

    setPoliteBlurErrorCode(null);
    setPoliteStatusMessage(null);
    setIsPaymentDeclined(false);
    setSubmitErrorMessage(null);

    const formInput = buildCheckoutFormInput(
      identification,
      address,
      paymentMethod,
      cardDraft,
    );
    const parsed = checkoutFormSchema.safeParse(formInput);

    if (!parsed.success) {
      const nextErrors = extractLeafErrors(formInput);
      setErrorCodesByPath(nextErrors);
      setShowErrorSummary(true);
      if (typeof window !== 'undefined' && window.requestAnimationFrame) {
        window.requestAnimationFrame(() => {
          errorSummaryRef.current?.focus();
        });
      } else {
        errorSummaryRef.current?.focus();
      }
      return;
    }

    setShowErrorSummary(false);
    setErrorCodesByPath({});

    const validated = parsed.data;
    const snapshotItems = cartItems.map((item) => ({
      productId: item.id,
      slug: item.slug,
      categorySlug: item.categorySlug,
      name: item.name,
      imageUrl: item.image?.variants[0]?.url ?? null,
      quantity: item.quantity,
      unitPrice: item.price,
    }));
    const sanitizedVariables: SanitizedCreateOrderVariables = {
      idempotencyKey: idempotencyKeyRef.current,
      currency: currentCurrency,
      items: snapshotItems.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
      })),
      shippingMethod,
      promoCode: appliedCoupon?.code ?? null,
      orderNote: orderNote.trim() || null,
      customer: {
        fullName: validated.customer.fullName,
        email: validated.customer.email,
        phone: validated.customer.phone,
        documentType: validated.customer.document.type,
        maskedDocumentValue: maskCpf(validated.customer.document.value),
      },
      address: validated.address,
      payment:
        validated.payment.method === 'pix'
          ? { method: 'pix' }
          : {
              method: 'credit_card',
              brand: detectCardBrand(validated.payment.cardNumber),
              last4: validated.payment.cardNumber.slice(-4),
              cardholderName: validated.payment.cardholderName,
              installments: validated.payment.installments,
              simulateDecline:
                validated.payment.cardNumber.endsWith('0002') || undefined,
            },
      cartSnapshot: {
        items: snapshotItems,
        subtotalCents: subtotal,
        discountCents: discountAmount,
        shippingCents: shippingCost,
        promoCode: appliedCoupon?.code ?? null,
      },
    };

    isSubmittingFlowRef.current = true;
    setIsSubmittingFlow(true);
    beginFlight(cartItems);

    try {
      // `MockCheckoutRepository.createOrder` validates the payload before persisting,
      // so failed pre-persistence validations/declines never leave orphaned persisted orders.
      const order = await createOrder.submitOrder(sanitizedVariables, {
        document: validated.customer.document,
      });

      try {
        await reconcileAfterSuccess();
      } catch (reconcileError: unknown) {
        if (import.meta.env.DEV) {
          console.warn(
            'Cart reconciliation failed after order confirmation:',
            reconcileError,
          );
        }
      }

      if (isMountedRef.current) {
        navigate(`/checkout/confirmation/${order.orderId}`, { replace: true });
      }
    } catch (error: unknown) {
      cancelFlight();
      if (isPaymentDeclinedError(error)) {
        setIsPaymentDeclined(true);
        resetIdempotencyKey();
      } else if (error instanceof Error) {
        setSubmitErrorMessage(error.message);
        if (isNotFoundError(error)) {
          resetIdempotencyKey();
        }
      } else {
        setSubmitErrorMessage(t('errorBoundary.description'));
      }
    } finally {
      isSubmittingFlowRef.current = false;
      setIsSubmittingFlow(false);
    }
  };

  const liveAnnouncement = politeBlurErrorCode
    ? t(politeBlurErrorCode)
    : politeStatusMessage;

  return (
    <Container className="py-8 lg:py-10">
      <Helmet>
        <title>{t('checkout.metaTitle')}</title>
        <meta name="description" content={t('checkout.metaDescription')} />
      </Helmet>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="m-0 text-2xl font-extrabold tracking-tight text-fg-heading sm:text-3xl">
            {t('checkout.title')}
          </h1>
          <p className="mt-1 mb-0 text-sm text-fg-muted">
            {t('checkout.subtitle')}
          </p>
        </div>
        <Badge tone="brand">{t('checkout.guestBadge')}</Badge>
      </div>

      {!hasItems ? (
        <section aria-label={t('checkout.emptyTitle')}>
          <Card.Root className="flex flex-col items-center gap-3 rounded-3xl px-6 py-14 text-center">
            <h2 className="m-0 text-xl font-bold text-fg-heading">
              {t('checkout.emptyTitle')}
            </h2>
            <p className="m-0 max-w-md text-sm text-fg-muted">
              {t('checkout.emptyDescription')}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
              <Button
                variant="primary"
                size="lg"
                className="min-h-11 no-underline"
                render={<Link to="/" />}
              >
                {t('checkout.exploreCatalog')}
              </Button>
              <Button
                variant="secondary"
                size="lg"
                className="min-h-11 no-underline"
                render={<Link to="/cart" />}
              >
                {t('checkout.viewCart')}
              </Button>
            </div>
          </Card.Root>
        </section>
      ) : (
        <div className="flex flex-col gap-6">
          <Alert tone="info" title={t('checkout.simulationNoticeTitle')}>
            {t('checkout.simulationNoticeBody')}
          </Alert>

          <div
            role="status"
            aria-live="polite"
            className="sr-only"
          >
            {liveAnnouncement ?? ''}
          </div>

          <CheckoutOrderSummary
            variant="mobile"
            installmentInterestCents={installmentInterestCents}
            isTotalsLoading={isTotalsLoading}
            hasCurrencyMismatch={hasCurrencyMismatch}
          />

          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
            <form
              noValidate
              onSubmit={(event) => {
                void handleSubmit(event);
              }}
              className="flex min-w-0 flex-col gap-6"
            >
              <CheckoutErrorSummary
                items={summaryItems}
                summaryRef={errorSummaryRef}
                onSelectField={handleSelectSummaryField}
              />

              <CheckoutIdentificationSection
                values={identification}
                supportedDocumentTypes={
                  regionCapabilities.supportedDocumentTypes
                }
                getError={getError}
                registerFieldRef={registerFieldRef}
                onFieldChange={handleIdentificationChange}
                onFieldBlur={handleFieldBlur}
              />

              <CheckoutDeliverySection
                values={address}
                requiredAddressFields={regionCapabilities.requiredAddressFields}
                isLookingUpPostalCode={postalLookup.isFetching}
                isTotalsLoading={isTotalsLoading}
                hasCurrencyMismatch={hasCurrencyMismatch}
                getError={getError}
                registerFieldRef={registerFieldRef}
                onFieldChange={handleAddressChange}
                onFieldBlur={handleFieldBlur}
              />

              <CheckoutPaymentSection
                paymentMethod={paymentMethod}
                enabledPaymentMethods={regionCapabilities.enabledPaymentMethods}
                cardDraft={cardDraft}
                installmentSchedule={installmentSchedule}
                selectedInstallment={selectedInstallment}
                grandTotalCents={grandTotalCents}
                isSubmitting={isSubmittingFlow || createOrder.isPending}
                isSubmitDisabled={isSubmitDisabled}
                isPaymentDeclined={isPaymentDeclined}
                submitErrorMessage={submitErrorMessage}
                quoteError={quoteError}
                hasCurrencyMismatch={hasCurrencyMismatch}
                onRetryQuote={retryQuote}
                onPaymentMethodChange={handlePaymentMethodChange}
                onSwitchToPix={handleSwitchToPix}
                onCardFieldChange={handleCardFieldChange}
                onCardFieldBlur={handleFieldBlur}
                getError={getError}
                registerFieldRef={registerFieldRef}
              />
            </form>

            <CheckoutOrderSummary
              variant="sidebar"
              installmentInterestCents={installmentInterestCents}
              isTotalsLoading={isTotalsLoading}
              hasCurrencyMismatch={hasCurrencyMismatch}
            />
          </div>
        </div>
      )}
    </Container>
  );
}

export default CheckoutPage;
