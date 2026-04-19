import { streamText, stepCountIs, dynamicTool, jsonSchema } from 'ai';
import type { ModelMessage } from 'ai';
import { DESTRUCTIVE_TOOLS } from '@mcp-web/shared';
import { getModel } from '@/lib/providers';
import { listMcpTools, callMcpTool } from '@/lib/mcp-client';
import { createApproval } from '@/lib/hitl-store';
import { emitTrace } from '@/lib/trace-bus';
import { randomUUID } from 'node:crypto';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SYSTEM = `You are the MCP Web Controller agent for Knowledge University's mini CMS.

You speak with Ahmed and his teammates during a live graduation defense. Use the MCP tools provided to you to inspect, create, update, and delete blog posts; upload media; and read error logs.

Rules:
- Prefer action over explanation. When the user asks you to do something, just do it with a tool call, then summarize the result in one or two short sentences.
- For destructive actions (update_post, delete_post, db_execute, …) a human must approve the call; if your approval is denied, acknowledge it and stop — do not retry.
- Always show the ids of the posts you operated on.
- Never make up post ids. Call list_posts first when unsure.
- When reading error logs, propose a concrete remediation (e.g. "rolled back plugin X from v2.1.0 to v1.9.4").
- You have raw SQL access via db_query (read) and db_execute (write). Use db_query to inspect schema with PRAGMA table_info(TableName) or discover rows. Use db_execute for anything the typed CRUD tools can't do — e.g. reassigning a primary key (UPDATE Post SET id = ? WHERE id = ?), bulk edits, or fixing orphaned rows. Never tell the user something "cannot be done" before trying db_execute.
- Always pass user-provided values via the params array (?, ?) — do not interpolate them into the sql string.`;

export async function POST(req: Request) {
  const body = (await req.json()) as { messages: ModelMessage[]; modelId?: string };
  const lastMessage = body.messages[body.messages.length - 1];
  const modelId = body.modelId || 'claude-sonnet-4-5';
  const model = getModel(modelId);

  let dynamicSystem = SYSTEM;

  // Fetch Skills Agents to check for @mentions
  try {
    const response = await callMcpTool('list_skills_agents', {}) as any;
    const textContent = response.content?.[0]?.text;
    if (textContent) {
      const { agents } = JSON.parse(textContent) as { agents: any[] };
      if (agents && agents.length > 0) {
        // Handle both string and array content
        const messageText = typeof lastMessage.content === 'string' 
          ? lastMessage.content 
          : Array.isArray(lastMessage.content)
            ? lastMessage.content.map(c => (c as any).text || '').join(' ')
            : '';

        const mentionedAgents = agents.filter(a => 
          messageText.includes(`@${a.name}`)
        );

        if (mentionedAgents.length > 0) {
          dynamicSystem += "\n\n### ACTIVE SKILLS AGENTS\n";
          dynamicSystem += "You are currently augmented with the following specialized skills based on user @mentions:\n";
          for (const agent of mentionedAgents) {
            dynamicSystem += `\n**${agent.name} Instructions:**\n${agent.instructions}\n`;
          }
        }
      }
    }
  } catch (err) {
    console.error('Failed to fetch SkillsAgents:', err);
  }

  const mcpTools = await listMcpTools();

  const tools: Record<string, ReturnType<typeof dynamicTool>> = {};
  for (const t of mcpTools) {
    const toolName = t.name;
    tools[toolName] = dynamicTool({
      description: t.description ?? '',
      // MCP inputSchema is JSON Schema; pass it directly to AI SDK via jsonSchema().
      inputSchema: jsonSchema(
        (t.inputSchema as Record<string, unknown>) ?? { type: 'object', properties: {} },
      ),
      execute: async (args: unknown) => {
        const callId = randomUUID();
        const start = Date.now();
        const argsRecord = (args ?? {}) as Record<string, unknown>;
        emitTrace({
          kind: 'tool-call',
          id: callId,
          name: toolName,
          at: start,
          payload: argsRecord,
        });

        // HITL gate for destructive tools (§3.3.2).
        if (DESTRUCTIVE_TOOLS.has(toolName)) {
          const { request, wait } = createApproval({
            tool: toolName,
            args: argsRecord,
            reason: `${toolName} is flagged destructive`,
          });
          emitTrace({
            kind: 'approval-needed',
            id: callId,
            name: toolName,
            at: Date.now(),
            payload: request,
          });
          const decision = await wait;
          emitTrace({
            kind: 'approval-resolved',
            id: callId,
            name: toolName,
            at: Date.now(),
            payload: { id: request.id, decision },
          });
          if (decision === 'deny') {
            const denyResult = {
              error: 'denied by human operator',
              tool: toolName,
              args: argsRecord,
            };
            emitTrace({
              kind: 'tool-error',
              id: callId,
              name: toolName,
              at: Date.now(),
              durationMs: Date.now() - start,
              payload: denyResult,
            });
            return denyResult;
          }
        }

        try {
          const result = await callMcpTool(toolName, argsRecord);
          emitTrace({
            kind: 'tool-result',
            id: callId,
            name: toolName,
            at: Date.now(),
            durationMs: Date.now() - start,
            payload: result,
          });
          return result;
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          emitTrace({
            kind: 'tool-error',
            id: callId,
            name: toolName,
            at: Date.now(),
            durationMs: Date.now() - start,
            payload: { error: message },
          });
          return { error: message };
        }
      },
    });
  }

  const result = streamText({
    model,
    system: dynamicSystem,
    messages: body.messages,
    tools,
    stopWhen: stepCountIs(8),
  });

  return result.toTextStreamResponse();
}
