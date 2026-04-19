export type PostStatus = 'draft' | 'published';

export interface Post {
  id: number;
  slug: string;
  title: string;
  content: string;
  status: PostStatus;
  author: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Media {
  id: number;
  filename: string;
  mimeType: string;
  size: number;
  url: string;
  uploadedBy: string;
  uploadedAt: string;
}

export interface ErrorLogEntry {
  id: number;
  level: 'error' | 'fatal' | 'warn';
  message: string;
  source: string;
  createdAt: string;
}

export interface AgentJwtClaims {
  sub: string;
  roles: string[];
  iat: number;
  exp: number;
}

export interface ApprovalRequest {
  id: string;
  tool: string;
  args: Record<string, unknown>;
  createdAt: number;
  reason: string;
}

export type ApprovalDecision = 'approve' | 'deny';

export interface ToolTraceEvent {
  kind: 'tool-call' | 'tool-result' | 'tool-error' | 'approval-needed' | 'approval-resolved';
  id: string;
  name: string;
  at: number;
  payload?: unknown;
  durationMs?: number;
}

export const DESTRUCTIVE_TOOLS = new Set<string>([
  'update_post', 'delete_post',
  'update_team_member', 'delete_team_member',
  'update_program', 'delete_program',
  'update_seminar', 'delete_seminar',
  'update_research_topic', 'delete_research_topic',
  'update_publication', 'delete_publication',
  'db_execute',
]);
