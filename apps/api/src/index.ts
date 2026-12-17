import { pingDatabase } from './db.ts';
import { handleRequest } from './http.ts';
import { createWorkerService } from './worker-service.ts';

function webhookSecret(env: Env): string | undefined {
  const value = env.REVENUECAT_WEBHOOK_AUTH;
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return handleRequest(request, createWorkerService(env), {
      pingDatabase: () => pingDatabase(env.DB),
      revenueCatWebhookAuth: webhookSecret(env),
    });
  },
} satisfies ExportedHandler<Env>;
