import { prisma } from '@/lib/db';
import { requireRole, unauthorized, verifyRequest } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await verifyRequest(req);
  if (!auth.ok) return unauthorized(auth.error, auth.status);
  const seminars = await prisma.seminar.findMany({ orderBy: { createdAt: 'desc' } });
  return Response.json({ seminars });
}

export async function POST(req: Request) {
  const auth = await verifyRequest(req);
  if (!auth.ok) return unauthorized(auth.error, auth.status);
  if (!requireRole(auth.claims, 'editor')) return unauthorized('editor role required', 403);
  const body = await req.json();
  const seminar = await prisma.seminar.create({ data: body });
  return Response.json({ seminar }, { status: 201 });
}
