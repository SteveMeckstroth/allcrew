import { handleRequest } from './http.ts';
import { createWorkerService } from './worker-service.ts';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return handleRequest(request, createWorkerService(env));
  },
} satisfies ExportedHandler<Env>;
