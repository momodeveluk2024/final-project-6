
import { SignJWT } from 'jose';

const CMS_BASE = 'http://localhost:3001';
const SECRET = 'knowledge-university-mcp-demo-secret-0123456789abcdef';

async function test() {
  console.log('Testing connectivity to CMS...');
  
  const encoder = new TextEncoder();
  const token = await new SignJWT({ sub: 'test', roles: ['admin'] })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setIssuer('mcp-server')
    .setAudience('cms')
    .setExpirationTime('1m')
    .sign(encoder.encode(SECRET));

  try {
    const res = await fetch(`${CMS_BASE}/api/v1/skills-agents`, {
      headers: { 'Authorization': 'Bearer ' + token }
    });
    console.log('Status:', res.status);
    const data = await res.json();
    console.log('Data:', data);
  } catch (err) {
    console.error('Connection failed:', (err as Error).message);
  }
}

test();
