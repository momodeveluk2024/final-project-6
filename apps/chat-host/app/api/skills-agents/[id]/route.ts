import { NextResponse } from 'next/server';
import { SignJWT } from 'jose';

const CMS_BASE = process.env.CMS_BASE_URL || 'http://localhost:3001';
const SECRET = process.env.MCP_SIGNING_SECRET || 'knowledge-university-mcp-demo-secret-0123456789abcdef';

async function getAuthToken() {
  const encoder = new TextEncoder();
  return await new SignJWT({ sub: 'chat-host', roles: ['admin'] })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setIssuer('mcp-server')
    .setAudience('cms')
    .setExpirationTime('1h')
    .sign(encoder.encode(SECRET));
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const token = await getAuthToken();
    const res = await fetch(`${CMS_BASE}/api/v1/skills-agents/${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': 'Bearer ' + token }
    });
    const data = await res.json();
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
