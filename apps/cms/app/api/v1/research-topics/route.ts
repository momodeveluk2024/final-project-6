import { prisma } from '@/lib/db';
import { requireRole, unauthorized, verifyRequest } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await verifyRequest(req);
  if (!auth.ok) return unauthorized(auth.error, auth.status);
  const topics = await prisma.researchTopic.findMany({ orderBy: { createdAt: 'desc' } });
  return Response.json({ topics });
}

export async function POST(req: Request) {
  const auth = await verifyRequest(req);
  if (!auth.ok) return unauthorized(auth.error, auth.status);
  if (!requireRole(auth.claims, 'editor')) return unauthorized('editor role required', 403);
  const body = await req.json();
  const topic = await prisma.researchTopic.create({ data: body });
  return Response.json({ topic }, { status: 201 });
}
