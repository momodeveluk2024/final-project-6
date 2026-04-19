import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyRequest, unauthorized } from '@/lib/auth';

export async function GET(req: Request) {
  try {
    const auth = await verifyRequest(req);
    if (!auth.ok) return unauthorized(auth.error, auth.status);

    const agents = await prisma.skillsAgent.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json({ agents });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const auth = await verifyRequest(req);
    if (!auth.ok) return unauthorized(auth.error, auth.status);
    const body = await req.json();
    const { name, description, instructions, icon } = body;

    if (!name || !instructions) {
      return NextResponse.json({ error: 'Name and instructions are required' }, { status: 400 });
    }

    const agent = await prisma.skillsAgent.create({
      data: {
        name,
        description,
        instructions,
        icon,
      },
    });

    return NextResponse.json({ agent });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
