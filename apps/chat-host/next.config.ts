import type { NextConfig } from 'next';
import { resolve } from 'path';
import { readFileSync, existsSync } from 'fs';

// Load .env from monorepo root (Next.js only auto-loads from its own project dir)
const rootEnv = resolve(__dirname, '../../.env');
if (existsSync(rootEnv)) {
  for (const line of readFileSync(rootEnv, 'utf-8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx < 1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (!process.env[key] && val) process.env[key] = val;
  }
}

const nextConfig: NextConfig = {
  typedRoutes: false,
  transpilePackages: ['@mcp-web/shared'],
  serverExternalPackages: ['@ai-sdk/google-vertex', 'google-auth-library'],
};

export default nextConfig;
