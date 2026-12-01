import { z } from 'zod';
import { BRAZIL_UFS } from '../primitives.js';
import type {
  AddressListResponseDTO,
  AddressResponseDTO,
  AuthCustomerResponseDTO,
  BrazilUF,
  ChangePasswordResponseDTO,
  CsrfTokenResponseDTO,
  CustomerAddressDTO,
  CustomerProfileDTO,
  GenericAcceptedResponseDTO,
  ResetPasswordResponseDTO,
  VerifyEmailResponseDTO,
} from './public.js';

export type {
  AddressListResponseDTO,
  AddressResponseDTO,
  AuthCustomerResponseDTO,
  BrazilUF,
  ChangePasswordResponseDTO,
  CsrfTokenResponseDTO,
  CustomerAddressDTO,
  CustomerProfileDTO,
  GenericAcceptedResponseDTO,
  ResetPasswordResponseDTO,
  VerifyEmailResponseDTO,
};

/**
 * Tolerant client-side identity schemas (`z.object` strips unknown keys by default in Zod 4)
 * enforcing exact DTO parity with server-side `.strict()` contracts so additive API fields
 * never break the UI.
 */

export const clientCustomerProfileDtoSchema = z.toZod<CustomerProfileDTO>()(
  z.object({
    id: z.uuid(),
    email: z.email(),
    fullName: z.string().min(1),
    phone: z.string().nullable(),
    emailVerified: z.boolean(),
    emailVerifiedAt: z.iso.datetime().nullable(),
    createdAt: z.iso.datetime(),
  }),
);

export const clientGenericAcceptedResponseSchema = z.toZod<GenericAcceptedResponseDTO>()(
  z.object({
    accepted: z.literal(true),
    message: z.string(),
  }),
);

export const clientAuthCustomerResponseSchema = z.toZod<AuthCustomerResponseDTO>()(
  z.object({
    customer: clientCustomerProfileDtoSchema,
  }),
);

export const clientCsrfTokenResponseSchema = z.toZod<CsrfTokenResponseDTO>()(
  z.object({
    csrfToken: z.string().min(1),
  }),
);

export const clientVerifyEmailResponseSchema = z.toZod<VerifyEmailResponseDTO>()(
  z.object({
    verified: z.literal(true),
  }),
);

export const clientResetPasswordResponseSchema = z.toZod<ResetPasswordResponseDTO>()(
  z.object({
    reset: z.literal(true),
  }),
);

export const clientChangePasswordResponseSchema = z.toZod<ChangePasswordResponseDTO>()(
  z.object({
    changed: z.literal(true),
  }),
);

export const clientCustomerAddressDtoSchema = z.toZod<CustomerAddressDTO>()(
  z.object({
    id: z.uuid(),
    label: z.string().nullable(),
    recipientName: z.string().min(1),
    phone: z.string().nullable(),
    postalCode: z.string().regex(/^\d{8}$/),
    street: z.string().min(1),
    number: z.string().min(1),
    complement: z.string().nullable(),
    neighborhood: z.string().min(1),
    city: z.string().min(1),
    state: z.enum(BRAZIL_UFS),
    country: z.literal('BR'),
    isDefault: z.boolean(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  }),
);

export const clientAddressResponseSchema = z.toZod<AddressResponseDTO>()(
  z.object({
    address: clientCustomerAddressDtoSchema,
  }),
);

export const clientAddressListResponseSchema = z.toZod<AddressListResponseDTO>()(
  z.object({
    items: z.array(clientCustomerAddressDtoSchema),
  }),
);
