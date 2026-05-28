import type { RouteResult } from './types';

const PROVIDER_CONFIGS = {
  openai: {
    prefix: 'openai/',
    baseUrl: 'https://api.openai.com/v1',
    authHeader: 'Authorization',
    authScheme: 'Bearer',
  },
  anthropic: {
    prefix: 'anthropic/',
    baseUrl: 'https://api.anthropic.com',
    authHeader: 'x-api-key',
    authScheme: '',
  },
  deepseek: {
    prefix: 'deepseek/',
    baseUrl: 'https://api.deepseek.com',
    authHeader: 'Authorization',
    authScheme: 'Bearer',
  },
  google: {
    prefix: 'google/',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    authHeader: 'x-goog-api-key',
    authScheme: '',
  },
} as const;

type Provider = keyof typeof PROVIDER_CONFIGS;

export function routeRequest(model: string): RouteResult {
  const upstreamKey = process.env.UPSTREAM_API_KEY ?? '';

  for (const [provider, cfg] of Object.entries(PROVIDER_CONFIGS)) {
    if (model.startsWith(cfg.prefix)) {
      const cleanModel = model.slice(cfg.prefix.length);
      const upstreamPath =
        provider === 'anthropic'
          ? `${cfg.baseUrl}/v1/messages`
          : provider === 'google'
          ? `${cfg.baseUrl}/models/${cleanModel}:generateContent`
          : `${cfg.baseUrl}/v1/chat/completions`;

      return {
        provider,
        model: cleanModel,
        upstreamPath,
        headers: {
          [cfg.authHeader]: cfg.authScheme ? `${cfg.authScheme} ${upstreamKey}` : upstreamKey,
          'Content-Type': 'application/json',
          ...(provider === 'anthropic' ? { 'anthropic-version': '2023-06-01' } : {}),
        },
      };
    }
  }

  // default: openai
  return {
    provider: 'openai',
    model,
    upstreamPath: `https://api.openai.com/v1/chat/completions`,
    headers: {
      Authorization: `Bearer ${upstreamKey}`,
      'Content-Type': 'application/json',
    },
  };
}