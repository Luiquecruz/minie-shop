import { z } from 'zod';
import { AUDIT_ACTOR_TYPES, STAFF_ROLE_CODES } from '../primitives.js';

export const staffRoleCodeSchema = z.enum(STAFF_ROLE_CODES);
export type StaffRoleCode = z.infer<typeof staffRoleCodeSchema>;

export const staffLoginRequestSchema = z.strictObject({
  email: z
    .string()
    .trim()
    .pipe(z.email({ error: 'Invalid email address' }).max(254)),
  password: z.string().min(1, { error: 'Password is required' }).max(256),
});

export type StaffLoginRequest = z.infer<typeof staffLoginRequestSchema>;

export const staffProfileDtoSchema = z.strictObject({
  id: z.uuid(),
  email: z.email(),
  fullName: z.string().min(1),
  isActive: z.boolean(),
  roles: z.array(z.string()),
  permissions: z.array(z.string()),
  createdAt: z.iso.datetime(),
});

export type StaffProfileDTO = z.infer<typeof staffProfileDtoSchema>;

export const adminMeResponseSchema = z.strictObject({
  staff: staffProfileDtoSchema,
});

export type AdminMeResponseDTO = z.infer<typeof adminMeResponseSchema>;

export const adminCustomerListItemSchema = z.strictObject({
  id: z.uuid(),
  email: z.email(),
  fullName: z.string().min(1),
  emailVerified: z.boolean(),
  isActive: z.boolean(),
  createdAt: z.iso.datetime(),
});

export type AdminCustomerListItemDTO = z.infer<typeof adminCustomerListItemSchema>;

export const adminCustomerListQuerySchema = z.strictObject({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  q: z.string().trim().max(120).optional(),
});

export type AdminCustomerListQuery = z.infer<typeof adminCustomerListQuerySchema>;

export const adminCustomerListResponseSchema = z.strictObject({
  items: z.array(adminCustomerListItemSchema),
  total: z.number().int().min(0),
  limit: z.number().int().min(1),
  offset: z.number().int().min(0),
});

export type AdminCustomerListResponseDTO = z.infer<typeof adminCustomerListResponseSchema>;

export const adminStaffListItemSchema = z.strictObject({
  id: z.uuid(),
  email: z.email(),
  fullName: z.string().min(1),
  isActive: z.boolean(),
  roles: z.array(z.string()),
  createdAt: z.iso.datetime(),
});

export type AdminStaffListItemDTO = z.infer<typeof adminStaffListItemSchema>;

export const adminStaffListResponseSchema = z.strictObject({
  items: z.array(adminStaffListItemSchema),
});

export type AdminStaffListResponseDTO = z.infer<typeof adminStaffListResponseSchema>;

export const updateStaffRolesRequestSchema = z.strictObject({
  roles: z.array(staffRoleCodeSchema).min(1, { error: 'At least one role is required' }),
});

export type UpdateStaffRolesRequest = z.infer<typeof updateStaffRolesRequestSchema>;

export const updateStaffRolesResponseSchema = z.strictObject({
  staff: adminStaffListItemSchema,
});

export type UpdateStaffRolesResponseDTO = z.infer<typeof updateStaffRolesResponseSchema>;

export const auditActorTypeSchema = z.enum(AUDIT_ACTOR_TYPES);
export type AuditActorTypeDTO = z.infer<typeof auditActorTypeSchema>;

export const auditLogEntryDtoSchema = z.strictObject({
  id: z.uuid(),
  actorType: auditActorTypeSchema,
  actorId: z.uuid().nullable(),
  action: z.string(),
  entityType: z.string(),
  entityId: z.string(),
  before: z.record(z.string(), z.unknown()).nullable(),
  after: z.record(z.string(), z.unknown()).nullable(),
  ipAddress: z.string().nullable(),
  userAgent: z.string().nullable(),
  requestId: z.string().nullable(),
  metadata: z.record(z.string(), z.unknown()),
  createdAt: z.iso.datetime(),
});

export type AuditLogEntryDTO = z.infer<typeof auditLogEntryDtoSchema>;

export const auditLogQuerySchema = z.strictObject({
  actorType: auditActorTypeSchema.optional(),
  actorId: z.uuid().optional(),
  action: z.string().trim().min(1).max(120).optional(),
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().min(1).max(512).optional(),
});

export type AuditLogQuery = z.infer<typeof auditLogQuerySchema>;

export const auditLogResponseSchema = z.strictObject({
  items: z.array(auditLogEntryDtoSchema),
  nextCursor: z.string().nullable(),
});

export type AuditLogResponseDTO = z.infer<typeof auditLogResponseSchema>;
