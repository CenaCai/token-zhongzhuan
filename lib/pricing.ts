import type { ModelPricing } from '@/lib/types';

export const DEFAULT_PRICING: Record<string, ModelPricing> = {
  'gpt-4o':            { promptCentsPer1M: 150,   completionCentsPer1M: 600,  defaultMaxTokens: 4096 },
  'gpt-4o-mini':       { promptCentsPer1M: 15,    completionCentsPer1M: 60,   defaultMaxTokens: 16384 },
  'gpt-4-turbo':       { promptCentsPer1M: 300,   completionCentsPer1M: 1200, defaultMaxTokens: 4096 },
  'gpt-3.5-turbo':     { promptCentsPer1M: 50,    completionCentsPer1M: 200,  defaultMaxTokens: 4096 },
  'claude-3-5-sonnet': { promptCentsPer1M: 150,   completionCentsPer1M: 750, defaultMaxTokens: 8192 },
  'claude-3-5-haiku':   { promptCentsPer1M: 8,     completionCentsPer1M: 40,   defaultMaxTokens: 8192 },
  'claude-3-opus':     { promptCentsPer1M: 750,   completionCentsPer1M: 3750, defaultMaxTokens: 4096 },
  'deepseek-chat':     { promptCentsPer1M: 14,    completionCentsPer1M: 28,   defaultMaxTokens: 4096 },
  'deepseek-coder':    { promptCentsPer1M: 14,    completionCentsPer1M: 28,   defaultMaxTokens: 16384 },
  'gemini-1.5-pro':    { promptCentsPer1M: 125,   completionCentsPer1M: 125,  defaultMaxTokens: 8192 },
  'gemini-1.5-flash':  { promptCentsPer1M: 7,     completionCentsPer1M: 7,    defaultMaxTokens: 8192 },
  'default':           { promptCentsPer1M: 100,   completionCentsPer1M: 300,  defaultMaxTokens: 4096 },
};

export function getModelPricing(modelName: string): ModelPricing {
  const base = modelName.split('/').pop() ?? modelName;
  return DEFAULT_PRICING[base] ?? DEFAULT_PRICING['default'];
}

export function calcCost(promptTokens: number, completionTokens: number, modelName: string): number {
  const p = getModelPricing(modelName);
  const promptCost = (promptTokens / 1_000_000) * p.promptCentsPer1M;
  const completionCost = (completionTokens / 1_000_000) * p.completionCentsPer1M;
  return Math.ceil(promptCost + completionCost);
}

export const MODEL_OPTIONS = [
  { value: 'openai/gpt-4o',             label: 'GPT-4o',             provider: 'OpenAI' },
  { value: 'openai/gpt-4o-mini',        label: 'GPT-4o-mini',        provider: 'OpenAI' },
  { value: 'openai/gpt-4-turbo',        label: 'GPT-4 Turbo',        provider: 'OpenAI' },
  { value: 'openai/gpt-3.5-turbo',      label: 'GPT-3.5 Turbo',      provider: 'OpenAI' },
  { value: 'anthropic/claude-3-5-sonnet', label: 'Claude 3.5 Sonnet', provider: 'Anthropic' },
  { value: 'anthropic/claude-3-5-haiku', label: 'Claude 3.5 Haiku',  provider: 'Anthropic' },
  { value: 'anthropic/claude-3-opus',   label: 'Claude 3 Opus',      provider: 'Anthropic' },
  { value: 'deepseek/deepseek-chat',    label: 'DeepSeek Chat',     provider: 'DeepSeek' },
  { value: 'deepseek/deepseek-coder',   label: 'DeepSeek Coder',    provider: 'DeepSeek' },
  { value: 'google/gemini-1.5-pro',     label: 'Gemini 1.5 Pro',     provider: 'Google' },
  { value: 'google/gemini-1.5-flash',   label: 'Gemini 1.5 Flash',   provider: 'Google' },
] as const;