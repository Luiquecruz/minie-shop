import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as rootContracts from './index.js';
import {
  clientCategoryDtoSchema,
  clientProductCardDtoSchema,
  clientProductSortSchema,
} from './catalog/client.js';
import { productCardDtoSchema, productSortSchema } from './catalog/public.js';
import {
  calculateInstallmentSchedule,
  checkoutFormSchema,
  clientOrderConfirmationDtoSchema,
  clientViaCepResponseSchema,
  detectCardBrand,
  isValidCpf,
  isValidLuhn,
  type CheckoutFormInput,
} from './checkout/client.js';
import { orderConfirmationDtoSchema } from './checkout/public.js';
import { PRODUCT_SORTS } from './primitives.js';
import {
  clientCsrfTokenResponseSchema,
  clientCustomerProfileDtoSchema,
} from './identity/client.js';
import { auditLogEntryDtoSchema } from './identity/admin.js';
import { customerProfileDtoSchema } from './identity/public.js';
import { clientSearchSuggestResponseSchema } from './search/client.js';
import { searchSuggestResponseSchema } from './search/public.js';

describe('@minieshop/contracts boundary and schema guarantees', () => {
  it('does not expose backend-internal searchIndexDocumentSchema in root barrel', () => {
    assert.equal('searchIndexDocumentSchema' in rootContracts, false);
  });

  it('rejects unknown fields on server .strict() schemas and strips them on client .strip() schemas', () => {
    const baseCard = {
      id: '11111111-1111-4111-8111-111111111111',
      slug: 'fone-bluetooth',
      name: 'Fone Bluetooth',
      price: { amount: 19990, currency: 'BRL' as const },
      inStock: true,
      image: null,
      highlights: [],
      categorySlug: 'audio',
    };

    const withExtra = { ...baseCard, futureServerField: 'v2' };

    assert.equal(productCardDtoSchema.safeParse(withExtra).success, false);
    const stripped = clientProductCardDtoSchema.parse(withExtra);
    assert.deepEqual(stripped, baseCard);
  });

  it('validates categorySlug on search suggestions for both server and client schemas', () => {
    const payload = {
      suggestions: [
        {
          slug: 'fone-bluetooth',
          name: 'Fone Bluetooth',
          categoryName: 'Áudio',
          categorySlug: 'audio',
        },
      ],
      mode: 'keyword' as const,
    };

    assert.deepEqual(searchSuggestResponseSchema.parse(payload), payload);
    assert.deepEqual(
      clientSearchSuggestResponseSchema.parse({
        ...payload,
        extra: true,
        suggestions: [{ ...payload.suggestions[0], futureRank: 1 }],
      }),
      payload,
    );
  });

  it('validates identity client tolerant schemas and strict server schemas', () => {
    const profile = {
      id: '22222222-2222-4222-8222-222222222222',
      email: 'customer@example.com',
      fullName: 'Ada Lovelace',
      phone: null,
      emailVerified: true,
      emailVerifiedAt: '2026-11-26T12:00:00.000Z',
      createdAt: '2026-11-26T11:00:00.000Z',
    };

    assert.equal(
      customerProfileDtoSchema.safeParse({ ...profile, internalFlag: true }).success,
      false,
    );
    assert.deepEqual(
      clientCustomerProfileDtoSchema.parse({ ...profile, internalFlag: true }),
      profile,
    );
    assert.deepEqual(
      clientCsrfTokenResponseSchema.parse({ csrfToken: 'tok_123', extra: 'ignored' }),
      { csrfToken: 'tok_123' },
    );
  });

  it('validates audit log record fields under Zod v4', () => {
    const entry = {
      id: '33333333-3333-4333-8333-333333333333',
      actorType: 'staff' as const,
      actorId: '44444444-4444-4444-8444-444444444444',
      action: 'staff.roles.updated',
      entityType: 'staff_user',
      entityId: '55555555-5555-4555-8555-555555555555',
      before: { roles: ['support'] },
      after: { roles: ['admin'] },
      ipAddress: '127.0.0.1',
      userAgent: 'vitest',
      requestId: 'req-1',
      metadata: { reason: 'promotion' },
      createdAt: '2026-11-26T12:00:00.000Z',
    };

    assert.deepEqual(auditLogEntryDtoSchema.parse(entry), entry);
  });

  it('keeps clientProductSortSchema aligned with PRODUCT_SORTS and server productSortSchema', () => {
    for (const sort of PRODUCT_SORTS) {
      assert.equal(clientProductSortSchema.parse(sort), sort);
      assert.equal(productSortSchema.parse(sort), sort);
    }

    assert.equal(clientProductSortSchema.safeParse('popular').success, false);
  });

  it('strips unknown additive fields across nested client schemas', () => {
    const category = {
      id: '66666666-6666-4666-8666-666666666666',
      slug: 'audio',
      name: 'Audio',
      productCount: 4,
      children: [
        {
          id: '77777777-7777-4777-8777-777777777777',
          slug: 'fones',
          name: 'Fones',
          productCount: 2,
          children: [],
        },
      ],
    };

    const strippedCategory = clientCategoryDtoSchema.parse({
      ...category,
      badge: 'new',
      children: [{ ...category.children[0], iconUrl: 'https://example.com/icon.svg' }],
    });
    assert.deepEqual(strippedCategory, category);
  });

  it('keeps checkout/client.ts free of runtime imports from public.ts or errors.ts', () => {
    const currentDir = dirname(fileURLToPath(import.meta.url));
    const clientSource = readFileSync(resolve(currentDir, './checkout/client.ts'), 'utf8');
    const importStatements = clientSource.match(/^import[\s\S]*?from\s+['"][^'"]+['"];/gm) ?? [];

    for (const stmt of importStatements) {
      if (
        /from\s+['"](?:\.\/public\.js|\.\.\/errors\.js|\.\.\/catalog\/public\.js)['"]/.test(stmt)
      ) {
        assert.match(stmt, /^import\s+type\b/, `Expected type-only import, got: ${stmt}`);
      } else {
        assert.match(
          stmt,
          /from\s+['"](?:zod|\.\.\/primitives\.js)['"]/,
          `Unexpected runtime import: ${stmt}`,
        );
      }
    }
  });

  it('rejects unknown fields on server orderConfirmationDtoSchema and strips them on clientOrderConfirmationDtoSchema', () => {
    const confirmation = {
      orderId: '88888888-8888-4888-8888-888888888888',
      orderNumber: 'MS-20261202-0001',
      status: 'awaiting_payment' as const,
      createdAt: '2026-12-02T12:00:00.000Z',
      currency: 'BRL' as const,
      shippingMethod: 'standard' as const,
      orderNote: null,
      customer: {
        fullName: 'Ada Lovelace',
        email: 'ada@example.com',
        phone: '+5511999999999',
        document: { type: 'CPF' as const, maskedValue: '***.***.***-25' },
      },
      address: {
        country: 'BR' as const,
        postalCode: '01001000',
        street: 'Praca da Se',
        number: '100',
        complement: null,
        neighborhood: 'Se',
        city: 'Sao Paulo',
        state: 'SP' as const,
      },
      items: [
        {
          productId: '99999999-9999-4999-8999-999999999999',
          slug: 'fone-bluetooth',
          categorySlug: 'audio',
          name: 'Fone Bluetooth',
          imageUrl: null,
          quantity: 1,
          unitPrice: { amount: 19990, currency: 'BRL' as const },
          lineTotal: { amount: 19990, currency: 'BRL' as const },
        },
      ],
      pricing: {
        subtotal: { amount: 19990, currency: 'BRL' as const },
        discount: { amount: 0, currency: 'BRL' as const },
        shipping: { amount: 1500, currency: 'BRL' as const },
        installmentInterest: { amount: 0, currency: 'BRL' as const },
        total: { amount: 21490, currency: 'BRL' as const },
        promoCode: null,
      },
      payment: {
        method: 'pix' as const,
        pixCode: '00020126580014br.gov.bcb.pix',
        qrSvgData: '<svg></svg>',
        expiresAt: '2026-12-02T13:00:00.000Z',
      },
    };

    const withAdditiveFields = {
      ...confirmation,
      futureOrderFlag: true,
      customer: {
        ...confirmation.customer,
        loyaltyTier: 'gold',
        document: { ...confirmation.customer.document, verified: true },
      },
      address: { ...confirmation.address, ibgeCode: '3550308' },
      items: [{ ...confirmation.items[0], warehouseCode: 'GRU-1' }],
      pricing: { ...confirmation.pricing, taxCents: 0 },
      payment: { ...confirmation.payment, providerRef: 'pix-123' },
    };

    assert.equal(orderConfirmationDtoSchema.safeParse(withAdditiveFields).success, false);
    assert.deepEqual(clientOrderConfirmationDtoSchema.parse(withAdditiveFields), confirmation);
  });

  it('validates Brazilian CPF mod-11 check digits and rejects repeated-digit sequences', () => {
    assert.equal(isValidCpf('52998224725'), true);
    assert.equal(isValidCpf('529.982.247-25'), true);
    assert.equal(isValidCpf('111.111.111-11'), false);
    assert.equal(isValidCpf('00000000000'), false);
    assert.equal(isValidCpf('52998224726'), false);
    assert.equal(isValidCpf('52998224735'), false);
    assert.equal(isValidCpf('12345'), false);
  });

  it('validates Luhn check digits and detects Visa, Mastercard, Elo, Amex, Hipercard, and unknown brands', () => {
    assert.equal(isValidLuhn('4111 1111 1111 1111'), true);
    assert.equal(isValidLuhn('4000 0000 0000 0002'), true);
    assert.equal(isValidLuhn('4111 1111 1111 1112'), false);
    assert.equal(isValidLuhn('123456'), false);

    assert.equal(detectCardBrand('4111 1111 1111 1111'), 'visa');
    assert.equal(detectCardBrand('5555 5555 5555 4444'), 'mastercard');
    assert.equal(detectCardBrand('2221 0000 0000 0009'), 'mastercard');
    assert.equal(detectCardBrand('4011 7800 0000 0000'), 'elo');
    assert.equal(detectCardBrand('4312 7400 0000 0000'), 'elo');
    assert.equal(detectCardBrand('5067 0000 0000 0000'), 'elo');
    assert.equal(detectCardBrand('6363 6800 0000 0000'), 'elo');
    assert.equal(detectCardBrand('6504 8500 0000 0000'), 'elo');
    assert.equal(detectCardBrand('3782 8224 6310 005'), 'amex');
    assert.equal(detectCardBrand('3400 0000 0000 009'), 'amex');
    assert.equal(detectCardBrand('6062 8200 0000 0000'), 'hipercard');
    assert.equal(detectCardBrand('3841 0000 0000 0000'), 'hipercard');
    assert.equal(detectCardBrand('9999 0000 0000 0000'), 'unknown');
    assert.equal(detectCardBrand(''), 'unknown');
  });

  it('computes integer-cent installment schedules with 1x-5x interest-free, 6x-12x interest, and exact remainder distribution', () => {
    const totalsToTest = [0, 1, 10000, 10001, 19999, 123457];

    for (const baseTotalCents of totalsToTest) {
      const schedule = calculateInstallmentSchedule(baseTotalCents);
      assert.equal(schedule.length, 12);

      for (const option of schedule) {
        if (option.count <= 5) {
          assert.equal(option.interestRatePercent, 0);
          assert.equal(option.interestCents, 0);
          assert.equal(option.totalCents, baseTotalCents);
        } else {
          assert.ok(option.interestRatePercent > 0);
          assert.ok(option.totalCents >= baseTotalCents);
          assert.equal(option.interestCents, option.totalCents - baseTotalCents);
        }

        assert.equal(Number.isInteger(option.firstInstallmentCents), true);
        assert.equal(Number.isInteger(option.installmentCents), true);
        assert.equal(Number.isInteger(option.interestCents), true);
        assert.equal(Number.isInteger(option.totalCents), true);
        assert.equal(option.hasRemainder, option.firstInstallmentCents !== option.installmentCents);
        assert.equal(
          option.firstInstallmentCents + option.installmentCents * (option.count - 1),
          option.totalCents,
        );
      }

      for (let i = 6; i < schedule.length; i += 1) {
        const prev = schedule[i - 1];
        const curr = schedule[i];
        assert.ok(prev && curr);
        assert.ok(curr.interestRatePercent > prev.interestRatePercent);
      }
    }

    const hundredReais = calculateInstallmentSchedule(10000);
    const threeX = hundredReais[2];
    assert.ok(threeX);
    assert.equal(threeX.firstInstallmentCents, 3334);
    assert.equal(threeX.installmentCents, 3333);
    assert.equal(threeX.hasRemainder, true);
    assert.equal(threeX.totalCents, 10000);

    // 6x tier = 150 bps (1.5%) computed cleanly via integer basis points
    const sixX = hundredReais[5];
    assert.ok(sixX);
    assert.equal(sixX.interestRatePercent, 1.5);
    assert.equal(sixX.interestCents, 150);
    assert.equal(sixX.totalCents, 10150);
  });

  it('validates checkoutFormSchema normalization, card expiry, Amex 4-digit vs 3-digit CVV, and stable error codes', () => {
    const validBaseInput: CheckoutFormInput = {
      customer: {
        fullName: '  Ada Lovelace  ',
        email: ' ada@example.com ',
        phone: '(11) 99999-8888',
        document: { type: 'CPF', value: '529.982.247-25' },
      },
      address: {
        postalCode: '01001-000',
        street: 'Praca da Se',
        number: '100',
        complement: 'Apto 12',
        neighborhood: 'Se',
        city: 'Sao Paulo',
        state: 'sp',
      },
      payment: { method: 'pix' },
    };

    const pixParsed = checkoutFormSchema.safeParse(validBaseInput);
    assert.equal(pixParsed.success, true);
    if (pixParsed.success) {
      assert.equal(pixParsed.data.customer.fullName, 'Ada Lovelace');
      assert.equal(pixParsed.data.customer.email, 'ada@example.com');
      assert.equal(pixParsed.data.customer.phone, '+5511999998888');
      assert.equal(pixParsed.data.customer.document.value, '52998224725');
      assert.equal(pixParsed.data.address.country, 'BR');
      assert.equal(pixParsed.data.address.postalCode, '01001000');
      assert.equal(pixParsed.data.address.state, 'SP');
    }

    const futureDate = new Date();
    const futureYear = String((futureDate.getFullYear() + 2) % 100).padStart(2, '0');
    const currentYear = String(futureDate.getFullYear() % 100).padStart(2, '0');
    const currentMonth = String(futureDate.getMonth() + 1).padStart(2, '0');

    const validVisa = checkoutFormSchema.safeParse({
      ...validBaseInput,
      payment: {
        method: 'credit_card',
        cardNumber: '4111 1111 1111 1111',
        cardholderName: 'ADA LOVELACE',
        expiry: `${currentMonth}/${currentYear}`,
        cvv: '123',
        installments: 3,
      },
    });
    assert.equal(validVisa.success, true);

    const validAmex = checkoutFormSchema.safeParse({
      ...validBaseInput,
      payment: {
        method: 'credit_card',
        cardNumber: '3782 8224 6310 005',
        cardholderName: 'ADA LOVELACE',
        expiry: `12/${futureYear}`,
        cvv: '1234',
        installments: 6,
      },
    });
    assert.equal(validAmex.success, true);

    const amexWithThreeDigitCvv = checkoutFormSchema.safeParse({
      ...validBaseInput,
      payment: {
        method: 'credit_card',
        cardNumber: '3782 8224 6310 005',
        cardholderName: 'ADA LOVELACE',
        expiry: `12/${futureYear}`,
        cvv: '123',
        installments: 1,
      },
    });
    assert.equal(amexWithThreeDigitCvv.success, false);
    if (!amexWithThreeDigitCvv.success) {
      assert.equal(amexWithThreeDigitCvv.error.issues[0]?.message, 'checkout.error.invalidCvvAmex');
      assert.deepEqual(amexWithThreeDigitCvv.error.issues[0]?.path, ['payment', 'cvv']);
    }

    const visaWithFourDigitCvv = checkoutFormSchema.safeParse({
      ...validBaseInput,
      payment: {
        method: 'credit_card',
        cardNumber: '4111 1111 1111 1111',
        cardholderName: 'ADA LOVELACE',
        expiry: `12/${futureYear}`,
        cvv: '1234',
        installments: 1,
      },
    });
    assert.equal(visaWithFourDigitCvv.success, false);
    if (!visaWithFourDigitCvv.success) {
      assert.equal(visaWithFourDigitCvv.error.issues[0]?.message, 'checkout.error.invalidCvv');
    }

    const malformedExpiry = checkoutFormSchema.safeParse({
      ...validBaseInput,
      payment: {
        method: 'credit_card',
        cardNumber: '4111 1111 1111 1111',
        cardholderName: 'ADA LOVELACE',
        expiry: '13/30',
        cvv: '123',
        installments: 1,
      },
    });
    assert.equal(malformedExpiry.success, false);
    if (!malformedExpiry.success) {
      assert.equal(malformedExpiry.error.issues[0]?.message, 'checkout.error.invalidCardExpiry');
    }

    const pastExpiry = checkoutFormSchema.safeParse({
      ...validBaseInput,
      payment: {
        method: 'credit_card',
        cardNumber: '4111 1111 1111 1111',
        cardholderName: 'ADA LOVELACE',
        expiry: '01/20',
        cvv: '123',
        installments: 1,
      },
    });
    assert.equal(pastExpiry.success, false);
    if (!pastExpiry.success) {
      assert.equal(pastExpiry.error.issues[0]?.message, 'checkout.error.cardExpired');
    }

    const invalidCustomerAndAddress = checkoutFormSchema.safeParse({
      customer: {
        fullName: '',
        email: 'bad-email',
        phone: '123',
        document: { type: 'CPF', value: '111.111.111-11' },
      },
      address: {
        postalCode: '123',
        street: 'A',
        number: '',
        neighborhood: 'B',
        city: 'C',
        state: 'XX',
      },
      payment: { method: 'pix' },
    });
    assert.equal(invalidCustomerAndAddress.success, false);
    if (!invalidCustomerAndAddress.success) {
      const messagesByPath = new Map(
        invalidCustomerAndAddress.error.issues.map((issue) => [
          issue.path.join('.'),
          issue.message,
        ]),
      );
      assert.equal(messagesByPath.get('customer.fullName'), 'checkout.error.fullNameRequired');
      assert.equal(messagesByPath.get('customer.email'), 'checkout.error.invalidEmail');
      assert.equal(messagesByPath.get('customer.phone'), 'checkout.error.invalidPhone');
      assert.equal(messagesByPath.get('customer.document.value'), 'checkout.error.invalidCpf');
      assert.equal(messagesByPath.get('address.postalCode'), 'checkout.error.invalidPostalCode');
      assert.equal(messagesByPath.get('address.street'), 'checkout.error.streetRequired');
      assert.equal(messagesByPath.get('address.number'), 'checkout.error.numberRequired');
      assert.equal(
        messagesByPath.get('address.neighborhood'),
        'checkout.error.neighborhoodRequired',
      );
      assert.equal(messagesByPath.get('address.city'), 'checkout.error.cityRequired');
      assert.equal(messagesByPath.get('address.state'), 'checkout.error.invalidState');
    }

    const shortNameResult = checkoutFormSchema.safeParse({
      ...validBaseInput,
      customer: { ...validBaseInput.customer, fullName: 'A' },
    });
    assert.equal(shortNameResult.success, false);
    if (!shortNameResult.success) {
      assert.equal(shortNameResult.error.issues[0]?.message, 'checkout.error.fullNameTooShort');
    }

    const viaCepValid = clientViaCepResponseSchema.parse({
      cep: '01001-000',
      logradouro: 'Praca da Se',
      bairro: 'Se',
      localidade: 'Sao Paulo',
      uf: 'SP',
      ibge: '3550308',
    });
    assert.deepEqual(viaCepValid, {
      logradouro: 'Praca da Se',
      bairro: 'Se',
      localidade: 'Sao Paulo',
      uf: 'SP',
    });
    assert.deepEqual(clientViaCepResponseSchema.parse({ erro: 'true' }), { erro: 'true' });

    // Oversized fields emit valid CheckoutErrorCode messages instead of default Zod limits
    const oversizedResult = checkoutFormSchema.safeParse({
      customer: {
        fullName: 'A'.repeat(121),
        email: `${'a'.repeat(250)}@example.com`,
        phone: '11999998888',
        document: { type: 'CPF', value: '52998224725' },
      },
      address: {
        postalCode: '01001000',
        street: 'S'.repeat(161),
        number: '1'.repeat(31),
        complement: 'C'.repeat(121),
        neighborhood: 'N'.repeat(121),
        city: 'C'.repeat(121),
        state: 'SP',
      },
      payment: {
        method: 'credit_card',
        cardNumber: '4111 1111 1111 1111',
        cardholderName: 'H'.repeat(121),
        expiry: `12/${futureYear}`,
        cvv: '123',
        installments: 1,
      },
    });
    assert.equal(oversizedResult.success, false);
    if (!oversizedResult.success) {
      const messagesByPath = new Map(
        oversizedResult.error.issues.map((issue) => [issue.path.join('.'), issue.message]),
      );
      assert.equal(messagesByPath.get('customer.fullName'), 'checkout.error.fullNameTooLong');
      assert.equal(messagesByPath.get('customer.email'), 'checkout.error.invalidEmail');
      assert.equal(messagesByPath.get('address.street'), 'checkout.error.streetTooLong');
      assert.equal(messagesByPath.get('address.number'), 'checkout.error.numberTooLong');
      assert.equal(messagesByPath.get('address.complement'), 'checkout.error.complementTooLong');
      assert.equal(
        messagesByPath.get('address.neighborhood'),
        'checkout.error.neighborhoodTooLong',
      );
      assert.equal(messagesByPath.get('address.city'), 'checkout.error.cityTooLong');
      assert.equal(
        messagesByPath.get('payment.cardholderName'),
        'checkout.error.cardholderTooLong',
      );
    }

    const nonStringComplement = checkoutFormSchema.safeParse({
      ...validBaseInput,
      address: {
        ...validBaseInput.address,
        complement: 12345 as unknown as string,
      },
    });
    assert.equal(nonStringComplement.success, false);
    if (!nonStringComplement.success) {
      assert.equal(
        nonStringComplement.error.issues[0]?.message,
        'checkout.error.invalidComplement',
      );
    }
    assert.equal(
      checkoutFormSchema.safeParse({
        ...validBaseInput,
        address: { ...validBaseInput.address, complement: null },
      }).success,
      true,
    );
    assert.equal(
      checkoutFormSchema.safeParse({
        ...validBaseInput,
        address: { ...validBaseInput.address, complement: undefined },
      }).success,
      true,
    );
  });
});
