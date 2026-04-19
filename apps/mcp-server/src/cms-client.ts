import { mintAgentToken } from './jwt.js';

const BASE = process.env.CMS_BASE_URL || 'http://localhost:3001';

async function call<T>(
  method: string,
  path: string,
  body?: unknown,
  opts: { sub?: string } = {},
): Promise<T> {
  const token = await mintAgentToken(opts.sub ?? 'ai-agent');
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`CMS ${method} ${path} → ${res.status}: ${text}`);
  }
  return (await res.json()) as T;
}

export const cms = {
  listPosts: (limit?: number) =>
    call<{ posts: unknown[] }>('GET', `/api/v1/posts${limit ? `?limit=${limit}` : ''}`),

  getPost: (id: number) => call<{ post: unknown }>('GET', `/api/v1/posts/${id}`),

  createPost: (input: { title: string; content: string; status?: string; author?: string; slug?: string; isHero?: boolean; tags?: string[] }) =>
    call<{ post: unknown }>('POST', '/api/v1/posts', input),

  updatePost: (
    id: number,
    input: { title?: string; content?: string; status?: string; author?: string; isHero?: boolean; tags?: string[] },
  ) => call<{ post: unknown }>('PATCH', `/api/v1/posts/${id}`, input),

  deletePost: (id: number) =>
    call<{ deleted: number; by: string }>('DELETE', `/api/v1/posts/${id}`),

  listTeam: () => call<{ members: unknown[] }>('GET', `/api/v1/team`),
  getTeamMember: (id: number) => call<{ member: unknown }>('GET', `/api/v1/team/${id}`),
  createTeamMember: (input: { name: string; title: string; role: string; imageUrl?: string; order?: number }) =>
    call<{ member: unknown }>('POST', '/api/v1/team', input),
  updateTeamMember: (id: number, input: any) => call<{ member: unknown }>('PATCH', `/api/v1/team/${id}`, input),
  deleteTeamMember: (id: number) => call<{ deleted: number }>('DELETE', `/api/v1/team/${id}`),

  listPrograms: () => call<{ programs: unknown[] }>('GET', `/api/v1/programs`),
  getProgram: (id: number) => call<{ program: unknown }>('GET', `/api/v1/programs/${id}`),
  createProgram: (input: { title: string; description: string; category: string; type?: string; imageUrl?: string; order?: number }) =>
    call<{ program: unknown }>('POST', '/api/v1/programs', input),
  updateProgram: (id: number, input: any) => call<{ program: unknown }>('PATCH', `/api/v1/programs/${id}`, input),
  deleteProgram: (id: number) => call<{ deleted: number }>('DELETE', `/api/v1/programs/${id}`),

  listSeminars: () => call<{ seminars: unknown[] }>('GET', `/api/v1/seminars`),
  getSeminar: (id: number) => call<{ seminar: unknown }>('GET', `/api/v1/seminars/${id}`),
  createSeminar: (input: { title: string; speaker: string; date: string; status?: string }) =>
    call<{ seminar: unknown }>('POST', '/api/v1/seminars', input),
  updateSeminar: (id: number, input: any) => call<{ seminar: unknown }>('PATCH', `/api/v1/seminars/${id}`, input),
  deleteSeminar: (id: number) => call<{ deleted: number }>('DELETE', `/api/v1/seminars/${id}`),

  listResearchTopics: () => call<{ topics: unknown[] }>('GET', `/api/v1/research-topics`),
  getResearchTopic: (id: number) => call<{ topic: unknown }>('GET', `/api/v1/research-topics/${id}`),
  createResearchTopic: (input: { name: string }) =>
    call<{ topic: unknown }>('POST', '/api/v1/research-topics', input),
  updateResearchTopic: (id: number, input: any) => call<{ topic: unknown }>('PATCH', `/api/v1/research-topics/${id}`, input),
  deleteResearchTopic: (id: number) => call<{ deleted: number }>('DELETE', `/api/v1/research-topics/${id}`),

  listPublications: () => call<{ publications: unknown[] }>('GET', `/api/v1/publications`),
  getPublication: (id: number) => call<{ publication: unknown }>('GET', `/api/v1/publications/${id}`),
  createPublication: (input: { title: string; author: string; date: string; imageUrl?: string; topic?: string }) =>
    call<{ publication: unknown }>('POST', '/api/v1/publications', input),
  updatePublication: (id: number, input: any) => call<{ publication: unknown }>('PATCH', `/api/v1/publications/${id}`, input),
  deletePublication: (id: number) => call<{ deleted: number }>('DELETE', `/api/v1/publications/${id}`),

  uploadMedia: (input: { filename: string; mimeType: string; size: number; url: string }) =>
    call<{ media: unknown }>('POST', '/api/v1/media', input),

  listSiteSettings: () => call<{ settings: unknown[] }>('GET', '/api/v1/settings'),
  updateSiteSetting: (key: string, value: string) => call<{ setting: unknown }>('POST', '/api/v1/settings', { key, value }),

  listSkillsAgents: () => call<{ agents: unknown[] }>('GET', '/api/v1/skills-agents'),
  createSkillsAgent: (input: { name: string; description?: string; instructions: string; icon?: string }) =>
    call<{ agent: unknown }>('POST', '/api/v1/skills-agents', input),
  updateSkillsAgent: (id: number, input: { name?: string; description?: string; instructions?: string; icon?: string }) =>
    call<{ agent: unknown }>('PATCH', `/api/v1/skills-agents/${id}`, input),
  deleteSkillsAgent: (id: number) => call<{ deleted: number }>('DELETE', `/api/v1/skills-agents/${id}`),

  getErrorLogs: (limit?: number) =>
    call<{ entries: unknown[] }>('GET', `/api/v1/logs/error${limit ? `?limit=${limit}` : ''}`),

  dbQuery: (sql: string, params?: (string | number | boolean | null)[]) =>
    call<{ mode: 'query'; rowCount: number; rows: unknown[] }>('POST', '/api/v1/db', {
      mode: 'query',
      sql,
      params,
    }),

  dbExecute: (sql: string, params?: (string | number | boolean | null)[]) =>
    call<{ mode: 'execute'; affected: number }>('POST', '/api/v1/db', {
      mode: 'execute',
      sql,
      params,
    }),
};
