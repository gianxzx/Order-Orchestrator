import { z } from 'zod';
import { insertOrderSchema, insertUserSchema, users, orders, webhookPayloadSchema } from './schema';

// ============================================
// SHARED ERROR SCHEMAS
// ============================================
export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
};

// ============================================
// API CONTRACT
// ============================================
export const api = {
  webhook: {
    receive: {
      method: 'POST' as const,
      path: '/api/webhook/orders',
      input: webhookPayloadSchema,
      responses: {
        200: z.object({ success: z.boolean(), orderId: z.string() }),
        400: errorSchemas.validation,
        500: errorSchemas.internal,
      },
    },
  },
  stats: {
    get: {
      method: 'GET' as const,
      path: '/api/stats',
      responses: {
        200: z.object({
          topChefs: z.array(z.custom<typeof users.$inferSelect>()),
          topCustomers: z.array(z.custom<typeof users.$inferSelect>()),
          activeOrders: z.number()
        }),
      },
    },
  },
};

// ============================================
// HELPER
// ============================================
export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}

// ============================================
// TYPE HELPERS
// ============================================
export type WebhookInput = z.infer<typeof api.webhook.receive.input>;
export type StatsResponse = z.infer<typeof api.stats.get.responses[200]>;
