import { prisma } from '@/lib/db';
import { requireRole, unauthorized, verifyRequest } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyRequest(req);
  if (!auth.ok) return unauthorized(auth.error, auth.status);
  const { id } = await params;
  const seminar = await prisma.seminar.findUnique({ where: { id: Number(id) } });
  if (!seminar) return new Response(JSON.stringify({ error: 'not found' }), { status: 404 });
  return Response.json({ seminar });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyRequest(req);
  if (!auth.ok) return unauthorized(auth.error, auth.status);
  if (!requireRole(auth.claims, 'editor')) return unauthorized('editor role required', 403);
  const { id } = await params;
  const body = await req.json();
  const seminar = await prisma.seminar.update({ where: { id: Number(id) }, data: body });
  return Response.json({ seminar });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyRequest(req);
  if (!auth.ok) return unauthorized(auth.error, auth.status);
  if (!requireRole(auth.claims, 'editor')) return unauthorized('editor role required', 403);
  const { id } = await params;
  await prisma.seminar.delete({ where: { id: Number(id) } });
  return Response.json({ deleted: Number(id) });
}
