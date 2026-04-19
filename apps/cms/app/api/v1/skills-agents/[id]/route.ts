import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyRequest, unauthorized } from '@/lib/auth';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await verifyRequest(req);
    if (!auth.ok) return unauthorized(auth.error, auth.status);
    const { id: idStr } = await params;
    const id = parseInt(idStr);
    const body = await req.json();

    const agent = await prisma.skillsAgent.update({
      where: { id },
      data: body,
    });

    return NextResponse.json({ agent });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await verifyRequest(req);
    if (!auth.ok) return unauthorized(auth.error, auth.status);
    const { id: idStr } = await params;
    const id = parseInt(idStr);

    await prisma.skillsAgent.delete({
      where: { id },
    });

    return NextResponse.json({ deleted: 1 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
