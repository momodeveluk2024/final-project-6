import { prisma } from '@/lib/db';
import { requireRole, unauthorized, verifyRequest } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyRequest(req);
  if (!auth.ok) return unauthorized(auth.error, auth.status);
  const { id } = await params;
  const publication = await prisma.publication.findUnique({ where: { id: Number(id) } });
  if (!publication) return new Response(JSON.stringify({ error: 'not found' }), { status: 404 });
  return Response.json({ publication });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyRequest(req);
  if (!auth.ok) return unauthorized(auth.error, auth.status);
  if (!requireRole(auth.claims, 'editor')) return unauthorized('editor role required', 403);
  const { id } = await params;
  const body = await req.json();
  const publication = await prisma.publication.update({ where: { id: Number(id) }, data: body });
  return Response.json({ publication });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyRequest(req);
  if (!auth.ok) return unauthorized(auth.error, auth.status);
  if (!requireRole(auth.claims, 'editor')) return unauthorized('editor role required', 403);
  const { id } = await params;
  await prisma.publication.delete({ where: { id: Number(id) } });
  return Response.json({ deleted: Number(id) });
}
