import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { cms } from './cms-client.js';

function asText(obj: unknown): { content: [{ type: 'text'; text: string }] } {
  return {
    content: [{ type: 'text', text: JSON.stringify(obj, null, 2) }],
  };
}

/**
 * Register all CMS tools on the MCP server. Each tool maps 1:1 to the
 * taxonomy in §3.2.2 of the thesis. Destructive tools are annotated so
 * the chat-host's HITL bridge can intercept them.
 */
export function registerTools(server: McpServer): void {
  server.registerTool(
    'list_posts',
    {
      title: 'List blog posts',
      description:
        'Return all posts (draft or published) from the CMS, newest first. Use this to discover what content exists before editing.',
      inputSchema: {
        limit: z.number().int().min(1).max(200).optional().describe('Max posts to return (default 50).'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false, title: 'List blog posts' },
    },
    async ({ limit }) => {
      const { posts } = await cms.listPosts(limit);
      return asText({ count: posts.length, posts });
    },
  );

  server.registerTool(
    'get_post',
    {
      title: 'Get a blog post',
      description: 'Return a single post by numeric id, including full content and metadata.',
      inputSchema: {
        id: z.number().int().positive().describe('The post id.'),
      },
      annotations: { readOnlyHint: true, title: 'Get a blog post' },
    },
    async ({ id }) => {
      const { post } = await cms.getPost(id);
      return asText(post);
    },
  );

  server.registerTool(
    'create_post',
    {
      title: 'Create a blog post',
      description:
        'Create a new blog post. Use published status unless asked to save as draft. The slug is derived automatically unless provided. Use isHero=true to feature this post in the website hero section.',
      inputSchema: {
        title: z.string().min(1).max(200).describe('Post title.'),
        content: z.string().min(1).describe('Post body (plain text or markdown).'),
        status: z.enum(['draft', 'published']).optional().describe('Publish status (default: published).'),
        author: z.string().optional().describe('Author name (default: "AI agent").'),
        isHero: z.boolean().optional().describe('Set to true to feature this post in the hero section.'),
        tags: z.array(z.string()).optional().describe('Optional tags for the post.'),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, title: 'Create a blog post' },
    },
    async (input) => {
      const { post } = await cms.createPost(input);
      return asText(post);
    },
  );

  server.registerTool(
    'update_post',
    {
      title: 'Update a blog post',
      description:
        'Update fields of an existing post. Marked as a destructive action — the chat host must obtain human approval before calling. Use isHero=true to swap the hero post.',
      inputSchema: {
        id: z.number().int().positive(),
        title: z.string().min(1).max(200).optional(),
        content: z.string().min(1).optional(),
        status: z.enum(['draft', 'published']).optional(),
        author: z.string().optional(),
        isHero: z.boolean().optional(),
        tags: z.array(z.string()).optional(),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        title: 'Update a blog post (requires approval)',
      },
    },
    async ({ id, ...rest }) => {
      const { post } = await cms.updatePost(id, rest);
      return asText(post);
    },
  );

  server.registerTool(
    'list_site_settings',
    {
      title: 'List site settings',
      description: 'Return all site-wide settings (hero title, badge, etc.).',
      inputSchema: {},
      annotations: { readOnlyHint: true, title: 'List site settings' },
    },
    async () => {
      const { settings } = await cms.listSiteSettings();
      return asText({ count: settings.length, settings });
    },
  );

  server.registerTool(
    'update_site_setting',
    {
      title: 'Update site setting',
      description: 'Update a site-wide setting like heroTitle, heroBadge, or heroSubtitle. Marked as destructive.',
      inputSchema: {
        key: z.string().min(1).describe('Setting key (e.g., heroTitle, heroBadge).'),
        value: z.string().describe('New value for the setting.'),
      },
      annotations: { readOnlyHint: false, destructiveHint: true, title: 'Update site setting (requires approval)' },
    },
    async ({ key, value }) => {
      const { setting } = await cms.updateSiteSetting(key, value);
      return asText(setting);
    },
  );

  server.registerTool(
    'list_skills_agents',
    {
      title: 'List specialized Skills Agents',
      description: 'Return all specialized Skills Agents and their custom instructions.',
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true, title: 'List Skills Agents' },
    },
    async () => {
      const { agents } = await cms.listSkillsAgents();
      return asText({ count: agents.length, agents });
    },
  );

  server.registerTool(
    'create_skills_agent',
    {
      title: 'Create a Skills Agent',
      description: 'Create a new specialized Skills Agent with custom instructions.',
      inputSchema: z.object({
        name: z.string().describe('The handle for @mentions, e.g., "DataAnalyst"'),
        description: z.string().optional().describe('What this agent does'),
        instructions: z.string().describe('The custom system instructions for this agent'),
        icon: z.string().optional().describe('Emoji or icon name'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, title: 'Create Skills Agent' },
    },
    async (input) => {
      const { agent } = await cms.createSkillsAgent(input);
      return asText(agent);
    },
  );

  server.registerTool(
    'update_skills_agent',
    {
      title: 'Update a Skills Agent',
      description: 'Update fields of an existing Skills Agent configuration. Marked as destructive.',
      inputSchema: z.object({
        id: z.number().int().positive(),
        name: z.string().optional(),
        description: z.string().optional(),
        instructions: z.string().optional(),
        icon: z.string().optional(),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, title: 'Update Skills Agent (requires approval)' },
    },
    async ({ id, ...rest }) => {
      const { agent } = await cms.updateSkillsAgent(id, rest);
      return asText(agent);
    },
  );

  server.registerTool(
    'delete_skills_agent',
    {
      title: 'Delete a Skills Agent',
      description: 'Permanently delete a Skills Agent. Marked as destructive.',
      inputSchema: z.object({
        id: z.number().int().positive(),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, title: 'Delete Skills Agent (requires approval)' },
    },
    async ({ id }) => {
      const result = await cms.deleteSkillsAgent(id);
      return asText(result);
    },
  );

  server.registerTool(
    'delete_post',
    {
      title: 'Delete a blog post',
      description:
        'Permanently delete a post by id. Marked as destructive — requires Human-in-the-Loop approval (see thesis §3.3.2).',
      inputSchema: {
        id: z.number().int().positive(),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: false,
        title: 'Delete a blog post (requires approval)',
      },
    },
    async ({ id }) => {
      const result = await cms.deletePost(id);
      return asText(result);
    },
  );

  server.registerTool(
    'upload_media',
    {
      title: 'Upload a media file',
      description:
        'Register a media asset (image/video/document) in the CMS. Pass either a public URL or a data: URL.',
      inputSchema: {
        filename: z.string(),
        mimeType: z.string(),
        size: z.number().int().nonnegative(),
        url: z.string().describe('Public URL or data: URL of the file.'),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, title: 'Upload a media file' },
    },
    async (input) => {
      const { media } = await cms.uploadMedia(input);
      return asText(media);
    },
  );

  server.registerTool(
    'get_error_logs',
    {
      title: 'Get recent error logs',
      description:
        'Fetch recent error/warn/fatal log entries. Use this to diagnose problems and propose self-healing actions.',
      inputSchema: {
        limit: z.number().int().min(1).max(200).optional(),
      },
      annotations: { readOnlyHint: true, title: 'Get error logs' },
    },
    async ({ limit }) => {
      const { entries } = await cms.getErrorLogs(limit);
      return asText({ count: entries.length, entries });
    },
  );
  server.registerTool(
    'list_team',
    {
      title: 'List team members',
      description: 'Return all team members from the CMS.',
      inputSchema: {},
      annotations: { readOnlyHint: true, title: 'List team members' },
    },
    async () => {
      const { members } = await cms.listTeam();
      return asText({ count: members.length, members });
    },
  );

  server.registerTool(
    'create_team_member',
    {
      title: 'Create a team member',
      description: 'Create a new team member.',
      inputSchema: {
        name: z.string(),
        title: z.string(),
        role: z.string(),
        imageUrl: z.string().optional(),
        order: z.number().optional(),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, title: 'Create team member' },
    },
    async (input) => {
      const { member } = await cms.createTeamMember(input);
      return asText(member);
    },
  );

  server.registerTool(
    'update_team_member',
    {
      title: 'Update a team member',
      description: 'Update fields of an existing team member.',
      inputSchema: {
        id: z.number().int().positive(),
        name: z.string().optional(),
        title: z.string().optional(),
        role: z.string().optional(),
        imageUrl: z.string().optional(),
        order: z.number().optional(),
      },
      annotations: { readOnlyHint: false, destructiveHint: true, title: 'Update team member (requires approval)' },
    },
    async ({ id, ...rest }) => {
      const { member } = await cms.updateTeamMember(id, rest);
      return asText(member);
    },
  );

  server.registerTool(
    'list_programs',
    {
      title: 'List academic programs',
      description: 'Return all academic programs from the CMS.',
      inputSchema: {},
      annotations: { readOnlyHint: true, title: 'List academic programs' },
    },
    async () => {
      const { programs } = await cms.listPrograms();
      return asText({ count: programs.length, programs });
    },
  );

  server.registerTool(
    'create_program',
    {
      title: 'Create a program',
      description: 'Create a new academic program or micro-credential.',
      inputSchema: {
        title: z.string(),
        description: z.string(),
        category: z.string(),
        type: z.enum(['degree', 'micro-credential']).optional(),
        imageUrl: z.string().optional(),
        order: z.number().optional(),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, title: 'Create program' },
    },
    async (input) => {
      const { program } = await cms.createProgram(input);
      return asText(program);
    },
  );

  server.registerTool(
    'list_seminars',
    {
      title: 'List seminars',
      description: 'Return all seminars from the CMS.',
      inputSchema: {},
      annotations: { readOnlyHint: true, title: 'List seminars' },
    },
    async () => {
      const { seminars } = await cms.listSeminars();
      return asText({ count: seminars.length, seminars });
    },
  );

  server.registerTool(
    'create_seminar',
    {
      title: 'Create a seminar',
      description: 'Create a new seminar event.',
      inputSchema: {
        title: z.string(),
        speaker: z.string(),
        date: z.string(),
        status: z.enum(['upcoming', 'past']).optional(),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, title: 'Create seminar' },
    },
    async (input) => {
      const { seminar } = await cms.createSeminar(input);
      return asText(seminar);
    },
  );

  server.registerTool(
    'list_research_topics',
    {
      title: 'List research topics',
      description: 'Return all research topics from the CMS.',
      inputSchema: {},
      annotations: { readOnlyHint: true, title: 'List research topics' },
    },
    async () => {
      const { topics } = await cms.listResearchTopics();
      return asText({ count: topics.length, topics });
    },
  );

  server.registerTool(
    'list_publications',
    {
      title: 'List publications',
      description: 'Return all publications from the CMS.',
      inputSchema: {},
      annotations: { readOnlyHint: true, title: 'List publications' },
    },
    async () => {
      const { publications } = await cms.listPublications();
      return asText({ count: publications.length, publications });
    },
  );

  server.registerTool(
    'db_query',
    {
      title: 'Run a read-only SQL query against the CMS database',
      description:
        'Execute a single read-only SQL statement (SELECT, PRAGMA, EXPLAIN) against the CMS SQLite DB via Prisma. Use this to inspect schema, discover ids, or read data that is not exposed through the typed CRUD tools. Use "?" placeholders and pass values in params to avoid SQL injection.',
      inputSchema: {
        sql: z.string().min(1).describe('A single read-only SQL statement. Example: "SELECT id, title FROM Post ORDER BY id".'),
        params: z.array(z.union([z.string(), z.number(), z.boolean(), z.null()])).optional().describe('Parameters for ? placeholders in the sql.'),
      },
      annotations: { readOnlyHint: true, title: 'Run SQL query (read-only)' },
    },
    async ({ sql, params }) => {
      const result = await cms.dbQuery(sql, params);
      return asText(result);
    },
  );

  server.registerTool(
    'db_execute',
    {
      title: 'Run a write SQL statement against the CMS database',
      description:
        'Execute a single write SQL statement (INSERT, UPDATE, DELETE, ALTER, CREATE) against the CMS SQLite DB via Prisma. This can modify primary keys, foreign keys, and any row. Destructive — the chat host must obtain human approval before calling. Use "?" placeholders with params for any user-provided values.',
      inputSchema: {
        sql: z.string().min(1).describe('A single SQL statement. Example: "UPDATE Post SET id = ? WHERE id = ?".'),
        params: z.array(z.union([z.string(), z.number(), z.boolean(), z.null()])).optional(),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: false,
        title: 'Run SQL (requires approval)',
      },
    },
    async ({ sql, params }) => {
      const result = await cms.dbExecute(sql, params);
      return asText(result);
    },
  );

  server.registerTool(
    'create_publication',
    {
      title: 'Create a publication',
      description: 'Create a new publication.',
      inputSchema: {
        title: z.string(),
        author: z.string(),
        date: z.string(),
        topic: z.string().optional(),
        imageUrl: z.string().optional(),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, title: 'Create publication' },
    },
    async (input) => {
      const { publication } = await cms.createPublication(input);
      return asText(publication);
    },
  );
}
