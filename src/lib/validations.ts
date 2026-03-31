import { z } from 'zod';

// User schemas
export const userUpdateSchema = z.object({
    name: z.string().min(2).max(100).optional(),
    city: z.string().max(100).optional().nullable(),
    state: z.string().max(100).optional().nullable(),
    preferredExams: z.array(z.string()).optional().nullable(),
});

export const emailValidation = z.string().email().refine((email) => {
    const domain = email.split('@')[1]?.toLowerCase();
    const allowedDomains = ['gmail.com'];
    const allowedProviders = ['outlook', 'yahoo', 'hotmail'];
    return allowedDomains.includes(domain) || allowedProviders.some(provider => domain.startsWith(provider + '.'));
}, "Only Gmail, Outlook, Yahoo, or Hotmail addresses are currently supported. Other domains will be live soon.");

export const userRegistrationSchema = z.object({
    name: z.string().min(2).max(100),
    email: emailValidation,
    phone: z.string().regex(/^[6-9]\d{9}$/, "Invalid phone number format"),
    password: z.string()
        .min(8, "Password must be at least 8 characters")
        .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
        .regex(/[a-z]/, "Password must contain at least one lowercase letter")
        .regex(/[0-9]/, "Password must contain at least one number"),
});

// Admin schemas
export const bulkUploadSchema = z.object({
    title: z.string().min(1),
    examUrl: z.string().url(),
    category: z.string().min(1),
    durationHours: z.number().min(0).optional(),
    durationMinutes: z.number().min(0).max(59).optional(),
    totalMarks: z.number().positive(),
    isFree: z.boolean().optional(),
});

export const testUpdateSchema = z.object({
    testId: z.string().min(1),
    folderId: z.string().optional().nullable(),
    title: z.string().min(1).optional(),
    duration: z.union([z.string().regex(/^\d+$/), z.number().int().nonnegative()]).optional(),
    totalMarks: z.union([z.string().regex(/^\d+$/), z.number().int().nonnegative()]).optional(),
    isFree: z.boolean().optional(),
    isActive: z.boolean().optional()
});

export const testDeleteSchema = z.object({
    testId: z.string().min(1)
});
