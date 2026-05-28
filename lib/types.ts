export interface User {
  id: string;
  apiKey: string;
  balance: number;       // USD cents
  rpm: number;
  createdAt: number;
  updatedAt: number;
  isActive: boolean;
}

export interface ApiKey {
  id: string;
  userId: string;
  name: string;
  createdAt: number;
  lastUsedAt: number | null;
  isActive: boolean;
}

export interface UsageLog {
  id: string;
  userId: string;
  apiKeyId: string;
  model: string;
  provider: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  costCents: number;
  latencyMs: number;
  statusCode: number;
  createdAt: number;
}

export interface ModelPricing {
  promptCentsPer1M: number;
  completionCentsPer1M: number;
  defaultMaxTokens: number;
}

export interface RouteResult {
  provider: string;
  model: string;
  upstreamPath: string;
  headers: Record<string, string>;
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system' | 'developer';
  content: string;
}

export interface RelayRequest {
  model: string;
  messages?: ChatMessage[];
  stream?: boolean;
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  stop?: string | string[];
  system?: string;
}

export interface RelayResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: Choice[];
  usage?: TokenUsage;
  provider?: string;
}

export interface Choice {
  index: number;
  message: ChatMessage;
  finishReason: string;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}