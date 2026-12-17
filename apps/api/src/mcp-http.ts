import { DomainError } from './domain/errors.ts';
import {
  authorizationServerMetadata,
  MCP_PROTOCOL_VERSION,
  MCP_SCOPE,
  protectedResourceMetadata,
  wwwAuthenticate,
} from './domain/mcp.ts';
import type { AllCrewService } from './domain/service.ts';

const MAX_BODY_BYTES = 1_000_000;

const MCP_PATHS = new Set([
  '/.well-known/oauth-protected-resource',
  '/.well-known/oauth-authorization-server',
  '/register',
  '/authorize',
  '/token',
  '/mcp',
]);

export function isMcpPath(path: string): boolean {
  return MCP_PATHS.has(path);
}

export async function handleMcpRequest(request: Request, service: AllCrewService): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();
  try {
    const response = await route(request, service, url, path, method);
    log(method, path, response.status);
    return response;
  } catch (error) {
    const response = toResponse(error);
    log(method, path, response.status);
    return response;
  }
}

async function route(request: Request, service: AllCrewService, url: URL, path: string, method: string): Promise<Response> {
  if (method === 'GET' && path === '/.well-known/oauth-protected-resource') {
    return json(protectedResourceMetadata());
  }
  if (method === 'GET' && path === '/.well-known/oauth-authorization-server') {
    return json(authorizationServerMetadata());
  }
  if (method === 'POST' && path === '/register') {
    return register(request, service);
  }
  if (method === 'GET' && path === '/authorize') {
    return authorize(request, service, url);
  }
  if (method === 'POST' && path === '/token') {
    return token(request, service);
  }
  if (path === '/mcp') return mcp(request, service, method);
  return json({ error: 'not_found', error_description: 'Route not found', code: 'NOT_FOUND' }, 404);
}

async function register(request: Request, service: AllCrewService): Promise<Response> {
  const body = await readJson(request);
  const redirectUris = stringArray(body, 'redirect_uris');
  const method = typeof body.token_endpoint_auth_method === 'string' ? body.token_endpoint_auth_method : undefined;
  const client = await service.registerOauthClient({
    clientName: requiredString(body, 'client_name'),
    redirectUris,
    tokenEndpointAuthMethod: method,
  });
  return json(
    {
      client_id: client.clientId,
      client_name: client.clientName,
      redirect_uris: client.redirectUris,
      token_endpoint_auth_method: client.tokenEndpointAuthMethod,
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
    },
    201,
  );
}

async function authorize(request: Request, service: AllCrewService, url: URL): Promise<Response> {
  const sessionToken = optionalBearer(request);
  if (!sessionToken) throw new DomainError('AUTH_REQUIRED', 'Sign in is required');
  const issued = await service.beginOauthAuthorization({
    sessionToken,
    clientId: url.searchParams.get('client_id') ?? '',
    redirectUri: url.searchParams.get('redirect_uri') ?? '',
    codeChallenge: url.searchParams.get('code_challenge'),
    codeChallengeMethod: url.searchParams.get('code_challenge_method'),
    state: url.searchParams.get('state'),
  });
  const location = new URL(issued.redirectUri);
  location.searchParams.set('code', issued.code);
  if (issued.state) location.searchParams.set('state', issued.state);
  return new Response(null, { status: 302, headers: { location: location.toString() } });
}

async function token(request: Request, service: AllCrewService): Promise<Response> {
  const form = await readForm(request);
  if (form.grant_type === 'authorization_code') {
    const issued = await service.exchangeOauthCode({
      code: form.code ?? '',
      clientId: form.client_id ?? '',
      redirectUri: form.redirect_uri ?? '',
      codeVerifier: form.code_verifier ?? '',
    });
    return tokenResponse(issued);
  }
  if (form.grant_type === 'refresh_token') {
    const issued = await service.refreshOauthToken({
      refreshToken: form.refresh_token ?? '',
      clientId: form.client_id ?? '',
    });
    return tokenResponse(issued);
  }
  throw new DomainError('VALIDATION', 'The grant type is not supported');
}

function tokenResponse(issued: { accessToken: string; refreshToken: string; expiresIn: number }): Response {
  return json({
    access_token: issued.accessToken,
    token_type: 'Bearer',
    expires_in: issued.expiresIn,
    refresh_token: issued.refreshToken,
    scope: MCP_SCOPE,
  });
}

async function mcp(request: Request, service: AllCrewService, method: string): Promise<Response> {
  if (method !== 'POST') {
    return json({ error: 'method_not_allowed', error_description: 'Streamable HTTP uses POST', code: 'METHOD_NOT_ALLOWED' }, 405, {
      allow: 'POST',
    });
  }
  if (!acceptsStreamable(request)) {
    return json(
      {
        error: 'not_acceptable',
        error_description: 'Streamable HTTP requires Accept: application/json and text/event-stream',
        code: 'NOT_ACCEPTABLE',
      },
      406,
    );
  }
  const message = await readJson(request);
  const id = message.id ?? null;
  const rpcMethod = typeof message.method === 'string' ? message.method : '';
  if (message.jsonrpc !== '2.0' || !rpcMethod) {
    return json({ jsonrpc: '2.0', id, error: { code: -32600, message: 'Invalid request' } }, 400);
  }
  if (rpcMethod === 'initialize') {
    return json({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: MCP_PROTOCOL_VERSION,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'AllCrew', version: '1.0.0' },
        instructions:
          'Tools run as the signed-in AllCrew user. Parents need AllCrew Pro. Coaches and leaders can read schedules for their own organizations.',
      },
    });
  }
  if (rpcMethod === 'notifications/initialized') {
    return new Response(null, { status: 202 });
  }
  const bearer = optionalBearer(request);
  if (rpcMethod === 'tools/list' || rpcMethod === 'tools/call') {
    if (!bearer) return unauthorized(id, new DomainError('MCP_AUTH_REQUIRED', 'AI companion sign-in is required'), false);
    try {
      if (rpcMethod === 'tools/list') {
        const tools = await service.listCompanionTools(bearer);
        return json({ jsonrpc: '2.0', id, result: { tools } });
      }
      const call = toolCall(message.params);
      const result = await service.callCompanionTool(bearer, call.name, call.args);
      return json({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: result.text }],
          structuredContent: result.data,
          isError: false,
        },
      });
    } catch (error) {
      if (error instanceof DomainError && isCompanionAuth(error.code)) return unauthorized(id, error, true);
      if (error instanceof DomainError && error.code === 'MCP_PRO_REQUIRED') {
        return json({ jsonrpc: '2.0', id, error: { code: -32002, message: error.message }, code: error.code }, 403);
      }
      if (error instanceof DomainError) {
        return json({
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: error.message }],
            structuredContent: { error: { code: error.code, message: error.message } },
            isError: true,
          },
        });
      }
      throw error;
    }
  }
  return json({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } }, 400);
}

function unauthorized(id: unknown, error: DomainError, invalidToken: boolean): Response {
  return json(
    {
      jsonrpc: '2.0',
      id,
      error: { code: -32001, message: error.message },
      code: error.code,
      error_description: error.message,
    },
    401,
    { 'www-authenticate': wwwAuthenticate(invalidToken) },
  );
}

function isCompanionAuth(code: string): boolean {
  return code === 'MCP_AUTH_REQUIRED' || code === 'MCP_TOKEN_REVOKED' || code === 'MCP_TOKEN_EXPIRED';
}

function toolCall(params: unknown): { name: string; args: Record<string, unknown> } {
  if (!params || typeof params !== 'object' || Array.isArray(params)) {
    throw new DomainError('VALIDATION', 'Tool call params are required');
  }
  const record = params as Record<string, unknown>;
  if (typeof record.name !== 'string' || record.name.trim() === '') {
    throw new DomainError('VALIDATION', 'Tool name is required');
  }
  if (record.arguments === undefined) return { name: record.name, args: {} };
  if (!record.arguments || typeof record.arguments !== 'object' || Array.isArray(record.arguments)) {
    throw new DomainError('VALIDATION', 'Tool arguments must be an object');
  }
  return { name: record.name, args: record.arguments as Record<string, unknown> };
}

function acceptsStreamable(request: Request): boolean {
  const accept = request.headers.get('accept') ?? '';
  return accept.includes('application/json') && accept.includes('text/event-stream');
}

function optionalBearer(request: Request): string | null {
  const header = request.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(\S+)$/.exec(header);
  return match?.[1] ?? null;
}

function toResponse(error: unknown): Response {
  if (error instanceof DomainError) {
    const status = error.code === 'AUTH_REQUIRED' ? 401 : 400;
    const oauthError =
      error.code === 'PKCE_MISMATCH' || error.code === 'AUTH_CODE_INVALID' ? 'invalid_grant' : 'invalid_request';
    return json(
      {
        error: error.code === 'AUTH_REQUIRED' ? 'login_required' : oauthError,
        error_description: error.message,
        code: error.code,
      },
      status,
    );
  }
  const message = error instanceof Error ? error.message : 'unknown';
  console.error(JSON.stringify({ service: 'allcrew-mcp', level: 'error', msg: 'unhandled', error: message }));
  return json({ error: 'server_error', error_description: 'Something went wrong', code: 'INTERNAL' }, 500);
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
  const text = await readText(request);
  try {
    const parsed = JSON.parse(text) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new DomainError('VALIDATION', 'Expected a JSON object');
    }
    return parsed as Record<string, unknown>;
  } catch (error) {
    if (error instanceof DomainError) throw error;
    throw new DomainError('VALIDATION', 'Expected a JSON object');
  }
}

async function readForm(request: Request): Promise<Record<string, string>> {
  const text = await readText(request);
  const params = new URLSearchParams(text);
  const data: Record<string, string> = {};
  for (const [key, value] of params) data[key] = value;
  return data;
}

async function readText(request: Request): Promise<string> {
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) throw new DomainError('VALIDATION', 'Request body is too large');
  return text;
}

function requiredString(body: Record<string, unknown>, key: string): string {
  const value = body[key];
  if (typeof value !== 'string' || value.trim() === '') throw new DomainError('VALIDATION', `${key} is required`);
  return value;
}

function stringArray(body: Record<string, unknown>, key: string): string[] {
  const value = body[key];
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    throw new DomainError('VALIDATION', `${key} must be a list of strings`);
  }
  return value as string[];
}

function json(data: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...extra },
  });
}

function log(method: string, path: string, status: number): void {
  const level = status >= 500 ? 'error' : 'info';
  const write = level === 'error' ? console.error : console.log;
  write(JSON.stringify({ service: 'allcrew-mcp', level, msg: 'request', method, path, status }));
}
