import { clearBuffer, snapshot, traceBus } from '@/lib/trace-bus';
import { denyAllPending } from '@/lib/hitl-store';
import type { ToolTraceEvent } from '@mcp-web/shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE() {
  const denied = denyAllPending();
  clearBuffer();
  return Response.json({ cleared: true, deniedPendingApprovals: denied });
}

/**
 * SSE endpoint streaming every tool-call / tool-result / approval event to
 * the audit panel in the chat UI. Emits the buffered history first so a
 * late-connecting viewer sees past events.
 */
export async function GET() {
  const encoder = new TextEncoder();
  let closed = false;
  let keepalive: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const safeSend = (data: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(data));
        } catch {
          cleanup();
        }
      };

      const send = (event: ToolTraceEvent) => {
        safeSend(`data: ${JSON.stringify(event)}\n\n`);
      };

      // Replay buffered events except approval-* — those are stateful and
      // re-emitting stale ones would recreate ghost approval cards on every
      // page reload. The active approvals still have live listeners via
      // traceBus (below), so genuinely pending ones are not lost.
      for (const ev of snapshot()) {
        if (ev.kind === 'approval-needed' || ev.kind === 'approval-resolved') continue;
        send(ev);
      }

      const listener = (ev: ToolTraceEvent) => send(ev);
      traceBus.on('event', listener);

      keepalive = setInterval(() => {
        safeSend(': keepalive\n\n');
      }, 15_000);

      const cleanup = () => {
        if (closed) return;
        closed = true;
        if (keepalive) clearInterval(keepalive);
        traceBus.off('event', listener);
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };

      // Stash cleanup so cancel() can call it
      (controller as unknown as { __cleanup?: () => void }).__cleanup = cleanup;
    },
    cancel(controller) {
      const ctrl = controller as unknown as { __cleanup?: () => void };
      ctrl?.__cleanup?.();
    },
  });

  return new Response(stream, {
    headers: {
      'content-type': 'text/event-stream',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    },
  });
}
