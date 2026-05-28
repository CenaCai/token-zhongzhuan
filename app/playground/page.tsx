'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { MODEL_OPTIONS } from '@/lib/pricing';

interface Message {
  role: 'user' | 'assistant' | 'system' | 'developer';
  content: string;
  model?: string;
  cost?: number;
  latencyMs?: number;
  error?: string;
}

interface Choice {
  message: { role: string; content: string };
  finishReason: string;
  delta?: { content?: string };
}

interface StreamChunk {
  choices?: Array<{ delta?: { content?: string }; finishReason?: string }>;
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? '';

export default function PlaygroundPage() {
  const [apiKey, setApiKey] = useState('');
  const [inputKey, setInputKey] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [model, setModel] = useState('openai/gpt-4o-mini');
  const [system, setSystem] = useState('你是一个有帮助的AI助手。');
  const [stream, setStream] = useState(true);
  const [temperature, setTemperature] = useState(0.7);
  const [maxTokens, setMaxTokens] = useState(4096);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [lastUsage, setLastUsage] = useState<{ promptTokens: number; completionTokens: number; cost: number; latencyMs: number } | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem('tz_api_key');
    if (saved) setApiKey(saved);
    else {
      const u = new URLSearchParams(window.location.search).get('apiKey');
      if (u) setApiKey(u);
    }
  }, []);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  async function send() {
    if (!input.trim() || !apiKey) return;
    const userMsg: Message = { role: 'user', content: input };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);
    setError('');
    setLastUsage(null);

    const buildMessages = () => [
      ...(system ? [{ role: 'system' as const, content: system }] : []),
      ...messages.map(m => ({ role: m.role, content: m.content })),
      { role: 'user' as const, content: input },
    ];

    const body: Record<string, unknown> = {
      model,
      messages: buildMessages(),
      temperature,
      max_tokens: maxTokens,
      stream,
    };

    try {
      const startMs = Date.now();
      const res = await fetch(`${API_BASE}/v1/chat/completions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        ...(stream ? {} : { signal: AbortSignal.timeout(120_000) }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: { message: res.statusText } }));
        throw new Error((err as { error: { message: string } }).error.message);
      }

      if (stream) {
        // SSE streaming
        const reader = res.body!.getReader();
        const decoder = new TextDecoder();
        let content = '';
        let assistantMsg: Message = { role: 'assistant', content: '', model, latencyMs: 0 };

        setMessages(prev => [...prev, assistantMsg]);

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const text = decoder.decode(value, { stream: true });
          for (const line of text.split('\n')) {
            if (!line.startsWith('data: ')) continue;
            const data = line.slice(6).trim();
            if (!data || data === '[DONE]') continue;
            try {
              const chunk: StreamChunk = JSON.parse(data);
              const delta = chunk.choices?.[0]?.delta?.content;
              if (delta) {
                content += delta;
                setMessages(prev => {
                  const last = prev[prev.length - 1];
                  return last?.role === 'assistant' ? [...prev.slice(0, -1), { ...last, content }] : prev;
                });
              }
            } catch { /* skip */ }
          }
        }

        const latencyMs = Date.now() - startMs;
        setMessages(prev => {
          const last = prev[prev.length - 1];
          return last?.role === 'assistant' ? [...prev.slice(0, -1), { ...last, latencyMs }] : prev;
        });
      } else {
        // Non-stream
        const data = await res.json() as { choices?: Choice[]; usage?: { prompt_tokens: number; completion_tokens: number } };
        const reply = data.choices?.[0]?.message?.content ?? '';
        const latencyMs = Date.now() - startMs;
        setMessages(prev => [...prev, { role: 'assistant', content: reply, model, latencyMs }]);
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : '请求失败';
      setMessages(prev => [...prev, { role: 'assistant', content: '', error: errMsg }]);
      setError(errMsg);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  function clearChat() { setMessages([]); setLastUsage(null); }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-white flex flex-col">

      {/* Top bar */}
      <div className="border-b border-[var(--border)] px-6 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-brand-600 flex items-center justify-center text-xs">⚡</div>
          <span className="font-semibold text-sm">Playground</span>
        </div>
        <div className="flex items-center gap-3">
          {!apiKey && (
            <input value={inputKey} onChange={e => setInputKey(e.target.value)}
              placeholder="粘贴你的 API Key" className="text-xs px-3 py-1.5 rounded border border-[var(--border)] bg-[var(--surface)] text-white placeholder-[var(--text-muted)] w-56 focus:outline-none focus:border-brand-500" />
          )}
          {apiKey && (
            <>
              <code className="text-xs font-mono text-brand-400">{apiKey}</code>
              <button onClick={() => navigator.clipboard.writeText(apiKey)} className="text-xs px-2 py-1 rounded border border-[var(--border)] hover:border-brand-500 text-[var(--text-muted)]">复制</button>
            </>
          )}
          <a href="/dashboard" className="text-xs text-[var(--text-muted)] hover:text-white border border-[var(--border)] px-3 py-1.5 rounded">控制台 →</a>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">

        {/* Sidebar */}
        <aside className="w-64 border-r border-[var(--border)] p-4 space-y-5 overflow-y-auto shrink-0">
          {/* Model */}
          <div>
            <label className="text-xs text-[var(--text-muted)] font-medium mb-2 block">模型</label>
            <select value={model} onChange={e => setModel(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-white text-sm focus:outline-none focus:border-brand-500">
              {MODEL_OPTIONS.map(m => (
                <option key={m.value} value={m.value}>{m.label} ({m.provider})</option>
              ))}
            </select>
          </div>

          {/* Temperature */}
          <div>
            <label className="text-xs text-[var(--text-muted)] font-medium mb-2 block">
              Temperature <span className="text-white font-normal">{temperature}</span>
            </label>
            <input type="range" min="0" max="2" step="0.1" value={temperature}
              onChange={e => setTemperature(parseFloat(e.target.value))}
              className="w-full accent-brand-600" />
            <div className="flex justify-between text-xs text-[var(--text-muted)] mt-1">
              <span>精确</span><span>创意</span>
            </div>
          </div>

          {/* Max tokens */}
          <div>
            <label className="text-xs text-[var(--text-muted)] font-medium mb-2 block">
              Max Tokens <span className="text-white font-normal">{maxTokens}</span>
            </label>
            <input type="range" min="64" max="16384" step="64" value={maxTokens}
              onChange={e => setMaxTokens(parseInt(e.target.value))}
              className="w-full accent-brand-600" />
          </div>

          {/* Stream toggle */}
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--text-muted)]">流式输出 (SSE)</span>
            <button onClick={() => setStream(s => !s)}
              className={`w-10 h-5 rounded-full transition-colors relative ${stream ? 'bg-brand-600' : 'bg-[var(--surface-2)]'}`}>
              <span className={`block w-4 h-4 rounded-full bg-white absolute top-0.5 transition-transform ${stream ? 'left-5.5' : 'left-0.5'}`} />
            </button>
          </div>

          {/* System prompt */}
          <div>
            <label className="text-xs text-[var(--text-muted)] font-medium mb-2 block">System Prompt</label>
            <textarea value={system} onChange={e => setSystem(e.target.value)} rows={4}
              className="w-full px-3 py-2 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-white text-sm resize-none focus:outline-none focus:border-brand-500" />
          </div>

          {/* Usage info */}
          {lastUsage && (
            <div className="p-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs space-y-1">
              <div className="text-[var(--text-muted)] mb-1">本次消耗</div>
              <div className="flex justify-between"><span className="text-[var(--text-muted)]">Prompt</span><span>{lastUsage.promptTokens}</span></div>
              <div className="flex justify-between"><span className="text-[var(--text-muted)]">Completion</span><span>{lastUsage.completionTokens}</span></div>
              <div className="flex justify-between"><span className="text-[var(--text-muted)]">延迟</span><span>{lastUsage.latencyMs}ms</span></div>
              <div className="flex justify-between font-medium text-yellow-400 border-t border-[var(--border)] pt-1 mt-1">
                <span>费用</span><span>${lastUsage.cost.toFixed(4)}</span>
              </div>
            </div>
          )}

          <button onClick={clearChat} className="w-full py-2 rounded-lg border border-[var(--border)] text-xs text-[var(--text-muted)] hover:border-red-500/50 hover:text-red-400 transition-colors">
            清空对话
          </button>
        </aside>

        {/* Main chat area */}
        <div className="flex-1 flex flex-col min-w-0">

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
            {messages.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-center">
                <div className="text-4xl mb-4">💬</div>
                <div className="text-lg font-medium text-white mb-2">开始对话</div>
                <div className="text-sm text-[var(--text-muted)]">
                  {!apiKey ? '先在顶部输入你的 API Key' : '输入消息后按 Enter 发送'}
                </div>
              </div>
            )}

            {messages.map((msg, i) => (
              <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.role !== 'user' && (
                  <div className="w-8 h-8 rounded-lg bg-brand-600 shrink-0 flex items-center justify-center text-xs mt-1">AI</div>
                )}
                <div className={`max-w-2xl ${msg.role === 'user' ? 'bg-brand-600 rounded-2xl rounded-br-md px-4 py-3' : ''}`}>
                  {msg.role !== 'user' ? (
                    <div className="rounded-2xl rounded-bl-md border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                      {msg.error ? (
                        <div className="text-red-400 text-sm">❌ {msg.error}</div>
                      ) : (
                        <div className="prose prose-invert prose-sm max-w-none whitespace-pre-wrap">{msg.content || (loading && i === messages.length - 1 ? <span className="animate-pulse text-[var(--text-muted)]">正在思考…</span> : '')}</div>
                      )}
                      {msg.latencyMs && (
                        <div className="text-xs text-[var(--text-muted)] mt-2">
                          {msg.model?.split('/')[1]} · {msg.latencyMs}ms
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-sm text-white whitespace-pre-wrap">{msg.content}</div>
                  )}
                </div>
                {msg.role === 'user' && <div className="w-8 h-8 rounded-lg bg-[var(--surface-2)] shrink-0 flex items-center justify-center text-xs mt-1">👤</div>}
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          {/* Input area */}
          <div className="border-t border-[var(--border)] p-4 shrink-0">
            <div className="flex items-end gap-3 max-w-3xl mx-auto">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={`${apiKey ? '输入消息，Enter 发送，Shift+Enter 换行…' : '先输入 API Key…'}`}
                rows={1}
                disabled={loading || !apiKey}
                className="flex-1 px-4 py-3 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-white placeholder-[var(--text-muted)] resize-none focus:outline-none focus:border-brand-500 text-sm disabled:opacity-50"
                style={{ minHeight: '48px', maxHeight: '160px' }}
              />
              <button
                onClick={send}
                disabled={loading || !input.trim() || !apiKey}
                className="w-10 h-10 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center shrink-0 transition-colors"
              >
                {loading ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <span>↑</span>}
              </button>
            </div>
            {error && <p className="text-xs text-red-400 mt-2 text-center">{error}</p>}
            <p className="text-xs text-center mt-1.5 text-[var(--text-muted)]">当前模型：<span className="text-brand-400 font-mono">{model}</span></p>
          </div>
        </div>
      </div>
    </div>
  );
}