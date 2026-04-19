import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
import type { ApprovalDecision, ApprovalRequest } from '@mcp-web/shared';

/**
 * Human-in-the-Loop approval store.
 *
 * When a destructive tool is about to execute, the chat route creates a
 * pending approval here and awaits `waitForDecision`. The UI calls
 * /api/approval/:id to resolve it.
 */

interface PendingApproval extends ApprovalRequest {
  resolve: (decision: ApprovalDecision) => void;
}

declare global {
  // eslint-disable-next-line no-var
  var __mcpHitl:
    | {
        pending: Map<string, PendingApproval>;
        events: EventEmitter;
      }
    | undefined;
}

const store =
  globalThis.__mcpHitl ??
  (globalThis.__mcpHitl = { pending: new Map(), events: new EventEmitter() });

store.events.setMaxListeners(0);

export function createApproval(input: {
  tool: string;
  args: Record<string, unknown>;
  reason: string;
}): { request: ApprovalRequest; wait: Promise<ApprovalDecision> } {
  const id = randomUUID();
  const request: ApprovalRequest = {
    id,
    tool: input.tool,
    args: input.args,
    reason: input.reason,
    createdAt: Date.now(),
  };

  const wait = new Promise<ApprovalDecision>((resolve) => {
    store.pending.set(id, { ...request, resolve });
  });

  store.events.emit('created', request);
  return { request, wait };
}

export function resolveApproval(id: string, decision: ApprovalDecision): boolean {
  const pending = store.pending.get(id);
  if (!pending) return false;
  store.pending.delete(id);
  pending.resolve(decision);
  store.events.emit('resolved', { id, decision });
  return true;
}

export function listPending(): ApprovalRequest[] {
  return Array.from(store.pending.values()).map(({ resolve: _, ...rest }) => rest);
}

/** Resolve every outstanding approval with `deny` so awaiting tool calls unblock. */
export function denyAllPending(): number {
  let n = 0;
  for (const [id, pending] of store.pending) {
    store.pending.delete(id);
    pending.resolve('deny');
    store.events.emit('resolved', { id, decision: 'deny' });
    n++;
  }
  return n;
}
