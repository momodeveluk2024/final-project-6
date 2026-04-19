import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireRole, unauthorized, verifyRequest } from '@/lib/auth';
import { uniqueSlug } from '@/lib/slug';

export const dynamic = 'force-dynamic';

const createSchema = z.object({
  title: z.string().min(1).max(200),
  content: z.string().min(1),
  status: z.enum(['draft', 'published']).optional().default('published'),
  author: z.string().max(100).optional(),
  slug: z.string().max(80).optional(),
  isHero: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
});

export async function GET(req: Request) {
  const auth = await verifyRequest(req);
  if (!auth.ok) return unauthorized(auth.error, auth.status);

  const { searchParams } = new URL(req.url);
  const take = Math.min(Number(searchParams.get('limit') ?? 50), 200);
  const posts = await prisma.post.findMany({
    take,
    orderBy: { updatedAt: 'desc' },
    include: { tags: true },
  });
  return Response.json({ posts });
}

export async function POST(req: Request) {
  const auth = await verifyRequest(req);
  if (!auth.ok) return unauthorized(auth.error, auth.status);
  if (!requireRole(auth.claims, 'editor')) {
    return unauthorized('editor role required', 403);
  }

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return new Response(JSON.stringify({ error: 'invalid body', details: parsed.error.flatten() }), {
      status: 400,
      headers: { 'content-type': 'application/json' },
    });
  }

  const slug = await uniqueSlug(parsed.data.slug || parsed.data.title, async (s) => {
    return (await prisma.post.count({ where: { slug: s } })) > 0;
  });

  const { tags, isHero, ...data } = parsed.data;

  const post = await prisma.$transaction(async (tx) => {
    if (isHero) {
      await tx.post.updateMany({
        where: { isHero: true },
        data: { isHero: false },
      });
    }

    return tx.post.create({
      data: {
        ...data,
        slug,
        isHero,
        author: data.author ?? auth.claims.sub,
        createdBy: auth.claims.sub,
        tags: {
          connectOrCreate: tags?.map(name => ({
            where: { name },
            create: { name },
          })) || [],
        },
      },
      include: { tags: true },
    });
  });

  return Response.json({ post }, { status: 201 });
}
