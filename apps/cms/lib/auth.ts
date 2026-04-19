import { jwtVerify } from 'jose';
import type { AgentJwtClaims } from '@mcp-web/shared';

const encoder = new TextEncoder();

function getSecret(): Uint8Array {
  const secret = process.env.MCP_SIGNING_SECRET;
  if (!secret) {
    throw new Error('MCP_SIGNING_SECRET is not set. Copy .env.example to .env at the repo root.');
  }
  return encoder.encode(secret);
}

export type AuthResult =
  | { ok: true; claims: AgentJwtClaims }
  | { ok: false; status: number; error: string };

export async function verifyRequest(req: Request): Promise<AuthResult> {
  const header = req.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) {
    return { ok: false, status: 401, error: 'missing bearer token' };
  }

  try {
    const { payload } = await jwtVerify(match[1]!, getSecret(), {
      algorithms: ['HS256'],
      audience: 'cms',
      issuer: 'mcp-server',
    });
    const claims = payload as unknown as AgentJwtClaims;
    if (!claims.sub || !Array.isArray(claims.roles)) {
      return { ok: false, status: 401, error: 'malformed token' };
    }
    return { ok: true, claims };
  } catch (err) {
    return {
      ok: false,
      status: 401,
      error: err instanceof Error ? err.message : 'invalid token',
    };
  }
}

export function requireRole(claims: AgentJwtClaims, role: string): boolean {
  return claims.roles.includes(role) || claims.roles.includes('admin');
}

export function unauthorized(message: string, status = 401): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}
