import { z } from 'zod';

export const PageOptsSchema = z.object({
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(100).optional(),
});

export type PageOpts = z.infer<typeof PageOptsSchema>;

export interface Paged<T> {
  items: T[];
  nextCursor?: string | null;
  hasMore: boolean;
}

export function createPagedSchema<T extends z.ZodTypeAny>(itemSchema: T) {
  return z.object({
    items: z.array(itemSchema),
    nextCursor: z.string().nullable(),
    hasMore: z.boolean(),
  });
}

export const MinorAmountSchema = z
  .string()
  .regex(/^\d+$/, 'Amount must be an integer minor-unit string');

export type MinorAmount = z.infer<typeof MinorAmountSchema>;