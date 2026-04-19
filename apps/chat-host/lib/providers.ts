/**
 * AI provider layer for the chat host.
 *
 * Adapted from `classroom/lib/ai/providers.ts` (Knowledge University's sibling
 * project). Supports two providers only:
 *   - anthropic (Claude) via the Anthropic API
 *   - vertex (Gemini) via Google Vertex AI
 *
 * Vertex auth is resolved in this priority order:
 *   1. GOOGLE_APPLICATION_CREDENTIALS  (path to service-account JSON)
 *   2. GOOGLE_VERTEX_API_KEY           (express-mode key)
 *   3. Application Default Credentials (gcloud auth application-default login)
 */

import { createAnthropic } from '@ai-sdk/anthropic';
import type { LanguageModel } from 'ai';

export type ProviderId = 'anthropic' | 'vertex';

export interface ModelInfo {
  id: string;
  name: string;
  providerId: ProviderId;
}

export const MODELS: ModelInfo[] = [
  { id: 'claude-sonnet-4-5', name: 'Claude Sonnet 4.5', providerId: 'anthropic' },
  { id: 'claude-haiku-4-5', name: 'Claude Haiku 4.5', providerId: 'anthropic' },
  { id: 'gemini-3.1-pro-preview', name: 'Gemini 3.1 Pro (Vertex)', providerId: 'vertex' },
  { id: 'gemini-3.1-flash-lite-preview', name: 'Gemini 3.1 Flash Lite (Vertex)', providerId: 'vertex' },
  { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash (Vertex)', providerId: 'vertex' },
  { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro (Vertex)', providerId: 'vertex' },
  { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash (Vertex)', providerId: 'vertex' },
  { id: 'gemini-2.5-flash-lite', name: 'Gemini 2.5 Flash Lite (Vertex)', providerId: 'vertex' },
];

export const DEFAULT_MODEL_ID = 'claude-sonnet-4-5';

export function findModel(modelId: string): ModelInfo {
  return MODELS.find((m) => m.id === modelId) ?? MODELS[0]!;
}

export function getModel(modelId: string): LanguageModel {
  const info = findModel(modelId);

  if (info.providerId === 'anthropic') {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error('ANTHROPIC_API_KEY is not set. See .env.example at the repo root.');
    }
    const anthropic = createAnthropic({ apiKey });
    return anthropic(info.id);
  }

  // Vertex — server-only. Dynamic require to avoid bundling google-auth-library on the client.
  if (typeof window !== 'undefined') {
    throw new Error('Vertex models can only be used on the server');
  }

  const project = process.env.GOOGLE_VERTEX_PROJECT;
  if (!project) {
    throw new Error('GOOGLE_VERTEX_PROJECT is not set. See .env.example at the repo root.');
  }
  // Gemini 3.x models are served from the 'global' endpoint, not a regional one.
  const isGemini3 = info.id.includes('gemini-3');
  const location = isGemini3 ? 'global' : (process.env.GOOGLE_VERTEX_LOCATION || 'us-central1');

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = eval('require')('@ai-sdk/google-vertex') as {
    createVertex: (opts: Record<string, unknown>) => (id: string) => LanguageModel;
  };

  const vertexOptions: Record<string, unknown> = { project, location };

  const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  const vertexApiKey = process.env.GOOGLE_VERTEX_API_KEY;

  if (credentialsPath) {
    vertexOptions.googleAuthOptions = { keyFile: credentialsPath, projectId: project };
  } else if (vertexApiKey) {
    vertexOptions.apiKey = vertexApiKey;
  }
  // else: ADC kicks in automatically

  const vertex = mod.createVertex(vertexOptions);
  return vertex(info.id);
}
