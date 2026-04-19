import { SignJWT } from 'jose';

const encoder = new TextEncoder();

function getSecret(): Uint8Array {
  const secret = process.env.MCP_SIGNING_SECRET;
  if (!secret) {
    throw new Error('MCP_SIGNING_SECRET is not set');
  }
  return encoder.encode(secret);
}

/**
 * Mint a short-lived JWT for CMS calls.
 * The `sub` claim is what appears in the CMS audit log — defaults to "ai-agent".
 */
export async function mintAgentToken(sub = 'ai-agent', roles = ['editor']): Promise<string> {
  return new SignJWT({ roles })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer('mcp-server')
    .setAudience('cms')
    .setSubject(sub)
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(getSecret());
}
