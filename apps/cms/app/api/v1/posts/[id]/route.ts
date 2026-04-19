import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireRole, unauthorized, verifyRequest } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const patchSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  content: z.string().min(1).optional(),
  status: z.enum(['draft', 'published']).optional(),
  author: z.string().max(100).optional(),
  isHero: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
});

function parseId(raw: string): number | null {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyRequest(req);
  if (!auth.ok) return unauthorized(auth.error, auth.status);

  const { id } = await params;
  const pid = parseId(id);
  if (!pid) return unauthorized('invalid id', 400);

  const post = await prisma.post.findUnique({ 
    where: { id: pid },
    include: { tags: true } 
  });
  if (!post) return unauthorized('post not found', 404);
  return Response.json({ post });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyRequest(req);
  if (!auth.ok) return unauthorized(auth.error, auth.status);
  if (!requireRole(auth.claims, 'editor')) {
    return unauthorized('editor role required', 403);
  }

  const { id } = await params;
  const pid = parseId(id);
  if (!pid) return unauthorized('invalid id', 400);

  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return new Response(JSON.stringify({ error: 'invalid body', details: parsed.error.flatten() }), {
      status: 400,
      headers: { 'content-type': 'application/json' },
    });
  }

  try {
    const { tags, isHero, ...data } = parsed.data;

    const post = await prisma.$transaction(async (tx) => {
      if (isHero) {
        await tx.post.updateMany({
          where: { isHero: true },
          data: { isHero: false },
        });
      }

      return tx.post.update({
        where: { id: pid },
        data: {
          ...data,
          isHero,
          tags: tags ? {
            set: [], // Clear existing
            connectOrCreate: tags.map(name => ({
              where: { name },
              create: { name },
            })),
          } : undefined,
        },
        include: { tags: true },
      });
    });

    return Response.json({ post });
  } catch (e) {
    console.error(e);
    return unauthorized('post not found', 404);
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyRequest(req);
  if (!auth.ok) return unauthorized(auth.error, auth.status);
  if (!requireRole(auth.claims, 'editor')) {
    return unauthorized('editor role required', 403);
  }

  const { id } = await params;
  const pid = parseId(id);
  if (!pid) return unauthorized('invalid id', 400);

  try {
    await prisma.post.delete({ where: { id: pid } });
    return Response.json({ deleted: pid, by: auth.claims.sub });
  } catch {
    return unauthorized('post not found', 404);
  }
}
