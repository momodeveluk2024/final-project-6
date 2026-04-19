import { EventEmitter } from 'node:events';
import type { ToolTraceEvent } from '@mcp-web/shared';

/**
 * Process-wide event bus for tool-call traces. The chat route emits events,
 * and the /api/trace SSE endpoint streams them to the audit panel.
 *
 * In dev Next.js HMR might recreate the module; we persist the emitter on
 * globalThis so subscribers don't get orphaned.
 */

declare global {
  // eslint-disable-next-line no-var
  var __mcpTraceBus: EventEmitter | undefined;
  // eslint-disable-next-line no-var
  var __mcpTraceBuffer: ToolTraceEvent[] | undefined;
}

const MAX_BUFFER = 200;

export const traceBus: EventEmitter =
  globalThis.__mcpTraceBus ?? (globalThis.__mcpTraceBus = new EventEmitter());

traceBus.setMaxListeners(0);

const buffer: ToolTraceEvent[] =
  globalThis.__mcpTraceBuffer ?? (globalThis.__mcpTraceBuffer = []);

export function emitTrace(event: ToolTraceEvent) {
  buffer.push(event);
  if (buffer.length > MAX_BUFFER) buffer.shift();
  traceBus.emit('event', event);
}

export function snapshot(): ToolTraceEvent[] {
  return buffer.slice();
}

export function clearBuffer(): void {
  buffer.length = 0;
}
