import { z } from 'zod';
import { BRAZIL_UFS } from '../primitives.js';

export { BRAZIL_UFS };

const trimmedEmailSchema = z
  .string()
  .trim()
  .pipe(z.email({ error: 'Invalid email address' }).max(254));

export const customerProfileDtoSchema = z.strictObject({
  id: z.uuid(),
  email: z.email(),
  fullName: z.string().min(1),
  phone: z.string().nullable(),
  emailVerified: z.boolean(),
  emailVerifiedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});

export type CustomerProfileDTO = z.infer<typeof customerProfileDtoSchema>;

export const registerRequestSchema = z.strictObject({
  email: trimmedEmailSchema,
  password: z.string().min(1, { error: 'Password is required' }).max(256),
  fullName: z.string().trim().min(2, { error: 'Full name must be at least 2 characters' }).max(120),
});

export type RegisterRequest = z.infer<typeof registerRequestSchema>;

export const genericAcceptedResponseSchema = z.strictObject({
  accepted: z.literal(true),
  message: z.string(),
});

export type GenericAcceptedResponseDTO = z.infer<typeof genericAcceptedResponseSchema>;

export const loginRequestSchema = z.strictObject({
  email: trimmedEmailSchema,
  password: z.string().min(1, { error: 'Password is required' }).max(256),
});

export type LoginRequest = z.infer<typeof loginRequestSchema>;

export const authCustomerResponseSchema = z.strictObject({
  customer: customerProfileDtoSchema,
});

export type AuthCustomerResponseDTO = z.infer<typeof authCustomerResponseSchema>;

export const csrfTokenResponseSchema = z.strictObject({
  csrfToken: z.string().min(1),
});

export type CsrfTokenResponseDTO = z.infer<typeof csrfTokenResponseSchema>;

export const verifyEmailRequestSchema = z.strictObject({
  token: z.string().min(1, { error: 'Verification token is required' }).max(512),
});

export type VerifyEmailRequest = z.infer<typeof verifyEmailRequestSchema>;

export const verifyEmailResponseSchema = z.strictObject({
  verified: z.literal(true),
});

export type VerifyEmailResponseDTO = z.infer<typeof verifyEmailResponseSchema>;

export const resendVerificationRequestSchema = z.strictObject({
  email: trimmedEmailSchema,
});

export type ResendVerificationRequest = z.infer<typeof resendVerificationRequestSchema>;

export const forgotPasswordRequestSchema = z.strictObject({
  email: trimmedEmailSchema,
});

export type ForgotPasswordRequest = z.infer<typeof forgotPasswordRequestSchema>;

export const resetPasswordRequestSchema = z.strictObject({
  token: z.string().min(1, { error: 'Reset token is required' }).max(512),
  newPassword: z.string().min(1, { error: 'New password is required' }).max(256),
});

export type ResetPasswordRequest = z.infer<typeof resetPasswordRequestSchema>;

export const resetPasswordResponseSchema = z.strictObject({
  reset: z.literal(true),
});

export type ResetPasswordResponseDTO = z.infer<typeof resetPasswordResponseSchema>;

export const changePasswordRequestSchema = z.strictObject({
  currentPassword: z.string().min(1, { error: 'Current password is required' }).max(256),
  newPassword: z.string().min(1, { error: 'New password is required' }).max(256),
});

export type ChangePasswordRequest = z.infer<typeof changePasswordRequestSchema>;

export const changePasswordResponseSchema = z.strictObject({
  changed: z.literal(true),
});

export type ChangePasswordResponseDTO = z.infer<typeof changePasswordResponseSchema>;

export const brazilUfSchema = z.preprocess(
  (val) => (typeof val === 'string' ? val.trim().toUpperCase() : val),
  z.enum(BRAZIL_UFS),
);

export type BrazilUF = z.infer<typeof brazilUfSchema>;

export const brazilPostalCodeSchema = z
  .string()
  .trim()
  .transform((val) => val.replace(/\D/g, ''))
  .refine((digits) => /^\d{8}$/.test(digits), {
    error: 'CEP must contain exactly 8 digits',
  });

export const brazilPhoneSchema = z
  .string()
  .trim()
  .transform((val) => {
    const digits = val.replace(/\D/g, '');
    if (digits.length === 10 || digits.length === 11) {
      return `+55${digits}`;
    }
    if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
      return `+${digits}`;
    }
    return digits;
  })
  .refine((normalized) => /^\+55\d{10,11}$/.test(normalized), {
    error: 'Phone must be a valid Brazilian phone number (10 or 11 digits with DDD)',
  });

export const updateMeRequestSchema = z
  .strictObject({
    fullName: z
      .string()
      .trim()
      .min(2, { error: 'Full name must be at least 2 characters' })
      .max(120)
      .optional(),
    phone: brazilPhoneSchema.nullable().optional(),
  })
  .refine((val) => val.fullName !== undefined || val.phone !== undefined, {
    error: 'At least one field (fullName or phone) must be provided',
  });

export type UpdateMeRequest = z.infer<typeof updateMeRequestSchema>;

export const customerAddressDtoSchema = z.strictObject({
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
});

export type CustomerAddressDTO = z.infer<typeof customerAddressDtoSchema>;

export const createAddressRequestSchema = z.strictObject({
  label: z.string().trim().min(1).max(60).nullable().optional(),
  recipientName: z.string().trim().min(2, { error: 'Recipient name is required' }).max(120),
  phone: brazilPhoneSchema,
  postalCode: brazilPostalCodeSchema,
  street: z.string().trim().min(2, { error: 'Street is required' }).max(160),
  number: z.string().trim().min(1, { error: 'Number is required' }).max(30),
  complement: z.string().trim().max(120).nullable().optional(),
  neighborhood: z.string().trim().min(2, { error: 'Neighborhood is required' }).max(120),
  city: z.string().trim().min(2, { error: 'City is required' }).max(120),
  state: brazilUfSchema,
  country: z.literal('BR').default('BR'),
  isDefault: z.boolean().optional(),
});

export type CreateAddressRequest = z.infer<typeof createAddressRequestSchema>;

export const updateAddressRequestSchema = z.strictObject({
  label: z.string().trim().min(1).max(60).nullable().optional(),
  recipientName: z.string().trim().min(2).max(120).optional(),
  phone: brazilPhoneSchema.optional(),
  postalCode: brazilPostalCodeSchema.optional(),
  street: z.string().trim().min(2).max(160).optional(),
  number: z.string().trim().min(1).max(30).optional(),
  complement: z.string().trim().max(120).nullable().optional(),
  neighborhood: z.string().trim().min(2).max(120).optional(),
  city: z.string().trim().min(2).max(120).optional(),
  state: brazilUfSchema.optional(),
  country: z.literal('BR').optional(),
  isDefault: z.boolean().optional(),
});

export type UpdateAddressRequest = z.infer<typeof updateAddressRequestSchema>;

export const addressResponseSchema = z.strictObject({
  address: customerAddressDtoSchema,
});

export type AddressResponseDTO = z.infer<typeof addressResponseSchema>;

export const addressListResponseSchema = z.strictObject({
  items: z.array(customerAddressDtoSchema),
});

export type AddressListResponseDTO = z.infer<typeof addressListResponseSchema>;
