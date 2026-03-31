import { z } from 'zod';

export const createCouponSchema = z.object({
    code: z.string().min(3, 'Code must be at least 3 characters').regex(/^[A-Z0-9_-]+$/, 'Code must contain only uppercase letters, numbers, underscores, and hyphens'),
    description: z.string().optional(),
    discountType: z.enum(['PERCENTAGE', 'FIXED', 'FREE']),
    discountValue: z.number().min(0),
    durationDays: z.number().int().min(1),
    maxRedemptions: z.number().int().min(1).optional().nullable(),
    maxPerUser: z.number().int().min(1).default(1),
    validFrom: z.string().or(z.date()).transform((val) => new Date(val)),
    validUntil: z.string().or(z.date()).optional().nullable().transform((val) => val ? new Date(val) : null),
    isActive: z.boolean().default(true),
});

export const updateCouponSchema = createCouponSchema.partial().extend({
    isActive: z.boolean().optional(),
});

export type CreateCouponInput = z.infer<typeof createCouponSchema>;
export type UpdateCouponInput = z.infer<typeof updateCouponSchema>;
