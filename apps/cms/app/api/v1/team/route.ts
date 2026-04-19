import { prisma } from '@/lib/db';
import { requireRole, unauthorized, verifyRequest } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await verifyRequest(req);
  if (!auth.ok) return unauthorized(auth.error, auth.status);
  const members = await prisma.teamMember.findMany({ orderBy: { order: 'asc' } });
  return Response.json({ members });
}

export async function POST(req: Request) {
  const auth = await verifyRequest(req);
  if (!auth.ok) return unauthorized(auth.error, auth.status);
  if (!requireRole(auth.claims, 'editor')) return unauthorized('editor role required', 403);
  const body = await req.json();
  const member = await prisma.teamMember.create({ data: body });
  return Response.json({ member }, { status: 201 });
}
