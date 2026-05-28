'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface ApiBalance {
  data: { total_credits: number; currency: string };
}

interface ApiKey {
  id: string; name: string; created_at: string; last_used_at: string | null;
}

interface UsageLog {
  id: string; model: string; provider: string;
  prompt_tokens: number; completion_tokens: number; total_tokens: number;
  cost: number; latency_ms: number; status_code: number; created_at: string;
}

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? '';

export default function DashboardPage() {
  const router = useRouter();
  const [apiKey, setApiKey] = useState('');
  const [balance, setBalance] = useState<number | null>(null);
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [logs, setLogs] = useState<UsageLog[]>([]);
  const [newKeyName, setNewKeyName] = useState('');
  const [activeTab, setActiveTab] = useState<'balance' | 'keys' | 'usage'>('balance');
  const [setupStep, setSetupStep] = useState<'input' | 'loading'>('input');
  const [setupError, setSetupError] = useState('');
  const [loadingCreate, setLoadingCreate] = useState(false);

  const loadData = useCallback(async (key: string) => {
    try {
      const headers = { Authorization: `Bearer ${key}` };
      const [bRes, kRes, uRes] = await Promise.all([
        fetch(`${API_BASE}/api/balance`, { headers }),
        fetch(`${API_BASE}/api/keys`, { headers }),
        fetch(`${API_BASE}/api/usage?limit=50`, { headers }),
      ]);
      if (bRes.ok) { const b: ApiBalance = await bRes.json(); setBalance(b.data.total_credits); }
      if (kRes.ok) { const k = await kRes.json(); setKeys(k.keys ?? []); }
      if (uRes.ok) { const u = await uRes.json(); setLogs(u.logs ?? []); }
    } catch (e) { console.error(e); }
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem('tz_api_key');
    if (saved) {
      setApiKey(saved);
      loadData(saved);
    }
  }, [loadData]);

  async function handleRegister(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSetupStep('loading');
    setSetupError('');
    const fd = new FormData(e.currentTarget);
    const secret = fd.get('secretKey') as string;

    try {
      // Register / get a new user + API key from the platform
      const res = await fetch(`${API_BASE}/api/admin/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secretKey: secret || undefined }),
      });
      const data = await res.json() as { apiKey?: string; error?: string };

      if (!res.ok || !data.apiKey) {
        setSetupError(data.error ?? '注册失败，请稍后重试');
        setSetupStep('input');
        return;
      }

      localStorage.setItem('tz_api_key', data.apiKey);
      if (secret) localStorage.setItem('tz_secret_key', secret);
      setApiKey(data.apiKey);
      await loadData(data.apiKey);
    } catch {
      setSetupError('网络错误，请稍后重试');
      setSetupStep('input');
    }
  }

  async function handleBind(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSetupStep('loading');
    setSetupError('');
    const fd = new FormData(e.currentTarget);
    const key = fd.get('apiKey') as string;
    const secret = fd.get('secretKey') as string;

    try {
      const res = await fetch(`${API_BASE}/api/balance`, { headers: { Authorization: `Bearer ${key}` } });
      if (!res.ok) throw new Error('Invalid key');
      localStorage.setItem('tz_api_key', key);
      if (secret) localStorage.setItem('tz_secret_key', secret);
      setApiKey(key);
      await loadData(key);
    } catch {
      setSetupError('API Key 无效或已过期');
      setSetupStep('input');
    }
  }

  async function handleCreateKey() {
    if (!newKeyName.trim()) return;
    setLoadingCreate(true);
    try {
      const res = await fetch(`${API_BASE}/api/keys`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newKeyName }),
      });
      if (res.ok) {
        const k: ApiKey = await res.json();
        setKeys(prev => [k, ...prev]);
        setNewKeyName('');
      }
    } finally {
      setLoadingCreate(false);
    }
  }

  function formatTime(iso: string) { return new Date(iso).toLocaleString('zh-CN'); }
  function totalCost() { return logs.reduce((s, l) => s + l.cost, 0); }

  // ── Setup screen ────────────────────────────────────────────────────────
  if (!apiKey) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center px-4">
        <div className="w-full max-w-md">
          {/* Tabs */}
          <div className="flex mb-6 border-b border-[var(--border)]">
            {['注册账号', '绑定已有Key'].map((tab, i) => (
              <button key={tab} onClick={() => { setSetupStep('input'); setSetupError(''); }}
                className={`px-4 pb-3 text-sm font-medium border-b-2 -mb-px ${i === 0 ? 'border-brand-500 text-white' : 'border-transparent text-[var(--text-muted)]'}`}>
                {tab}
              </button>
            ))}
          </div>

          <div className="p-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
            <form onSubmit={setupStep === 'loading' ? undefined : handleRegister}>
              <h2 className="text-lg font-semibold text-white mb-1">创建你的账号</h2>
              <p className="text-sm text-[var(--text-muted)] mb-5">注册即获 <span className="text-brand-400 font-medium">$5.00</span> 体验额度</p>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-[var(--text-muted)] mb-1">密钥 <span className="text-xs opacity-50">(仅用于后台管理)</span></label>
                  <input name="secretKey" placeholder="可选，妥善保管" className="w-full px-4 py-2.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-white placeholder-[var(--text-muted)] focus:outline-none focus:border-brand-500 text-sm" />
                </div>
                <button type="submit" disabled={setupStep === 'loading'} className="w-full py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-medium text-sm">
                  {setupStep === 'loading' ? '创建中…' : '注册并获取 API Key'}
                </button>
              </div>
              {setupError && <p className="mt-3 text-sm text-red-400">{setupError}</p>}
            </form>

            <div className="mt-4 pt-4 border-t border-[var(--border)]">
              <p className="text-xs text-center text-[var(--text-muted)]">
                已有账号？粘贴你的 <code className="text-brand-400">tz_xxx</code> API Key 开始使用
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-white">
      {/* Top bar */}
      <div className="border-b border-[var(--border)] px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-brand-600 flex items-center justify-center">
            <span className="text-xs">⚡</span>
          </div>
          <span className="font-semibold text-sm">Token中转站</span>
        </div>
        <div className="flex items-center gap-3">
          <code className="text-xs font-mono text-brand-400">{apiKey}</code>
          <button onClick={() => { navigator.clipboard.writeText(apiKey); }} className="text-xs px-2 py-1 rounded border border-[var(--border)] hover:border-brand-500 text-[var(--text-muted)]">复制</button>
          <button onClick={() => { localStorage.removeItem('tz_api_key'); localStorage.removeItem('tz_secret_key'); setApiKey(''); }} className="text-xs text-[var(--text-muted)] hover:text-white">退出</button>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-6">

        {/* Stat cards */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          {[
            { label: '账户余额', value: balance !== null ? `$${balance.toFixed(2)}` : '加载中…', sub: null },
            { label: '累计消费', value: `$${totalCost().toFixed(4)}`, sub: null },
            { label: '调用次数', value: logs.length, sub: null },
          ].map(c => (
            <div key={c.label} className="p-5 rounded-xl border border-[var(--border)] bg-[var(--surface)]">
              <div className="text-xs text-[var(--text-muted)] mb-1">{c.label}</div>
              <div className="text-2xl font-bold">{c.value}</div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-6 border-b border-[var(--border)]">
          {(['balance', 'keys', 'usage'] as const).map(t => (
            <button key={t} onClick={() => setActiveTab(t)} className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${activeTab === t ? 'border-brand-500 text-white' : 'border-transparent text-[var(--text-muted)] hover:text-white'}`}>
              {t === 'balance' ? '余额 & 充值' : t === 'keys' ? 'API Keys' : '用量记录'}
            </button>
          ))}
        </div>

        {/* Balance tab */}
        {activeTab === 'balance' && (
          <div className="space-y-4">
            <div className="p-5 rounded-xl border border-[var(--border)] bg-[var(--surface)]">
              <div className="text-sm text-[var(--text-muted)] mb-2">可用余额</div>
              <div className="text-4xl font-bold text-white">${balance !== null ? balance.toFixed(2) : '—'}</div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-xl border border-[var(--border)] bg-[var(--surface)]">
                <div className="text-sm font-medium text-white mb-3">快速充值</div>
                <div className="flex gap-2 flex-wrap">
                  {[100, 500, 1000, 5000].map(cents => (
                    <button key={cents} className="px-4 py-2 rounded-lg border border-[var(--border)] hover:border-brand-500 text-sm text-[var(--text-muted)]">
                      ${(cents / 100).toFixed(0)}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-3">点击充值（实际充值功能需接入支付）</p>
              </div>
              <div className="p-5 rounded-xl border border-[var(--border)] bg-[var(--surface)]">
                <div className="text-sm font-medium text-white mb-3">用量估算</div>
                <div className="space-y-2">
                  {['gpt-4o-mini', 'claude-3-5-haiku', 'deepseek-chat'].map(model => (
                    <div key={model} className="flex justify-between text-sm">
                      <span className="text-[var(--text-muted)] font-mono">{model}</span>
                      <span className="text-white">
                        {balance !== null ? Math.floor(balance / (model.includes('haiku') ? 0.0004 : model.includes('deepseek') ? 0.00028 : 0.0006)).toLocaleString() : '—'} 次
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Keys tab */}
        {activeTab === 'keys' && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <input value={newKeyName} onChange={e => setNewKeyName(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleCreateKey()}
                placeholder="Key 名称，如：我的应用 A" className="flex-1 px-4 py-2.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-white placeholder-[var(--text-muted)] focus:outline-none focus:border-brand-500 text-sm" />
              <button onClick={handleCreateKey} disabled={loadingCreate || !newKeyName.trim()}
                className="px-5 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-medium">
                创建
              </button>
            </div>
            <div className="space-y-2">
              {keys.length === 0 && <div className="text-sm text-[var(--text-muted)] py-10 text-center border border-dashed border-[var(--border)] rounded-xl">还没有 API Key，创建一个开始使用</div>}
              {keys.map(k => (
                <div key={k.id} className="flex items-center justify-between p-4 rounded-xl border border-[var(--border)] bg-[var(--surface)]">
                  <div>
                    <div className="font-medium text-white">{k.name}</div>
                    <div className="text-xs text-[var(--text-muted)] mt-0.5">
                      创建于 {formatTime(k.created_at)} {k.last_used_at && `· 上次使用 ${formatTime(k.last_used_at)}`}
                    </div>
                  </div>
                  <span className="text-xs text-green-400 bg-green-400/10 px-2 py-1 rounded">活跃</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Usage tab */}
        {activeTab === 'usage' && (
          <div className="rounded-xl border border-[var(--border)] overflow-hidden">
            <table className="w-full text-sm">
              <thead className="border-b border-[var(--border)] bg-[var(--surface)]">
                <tr>
                  <th className="text-left py-2.5 px-4 text-[var(--text-muted)] font-medium">时间</th>
                  <th className="text-left py-2.5 px-4 text-[var(--text-muted)] font-medium">模型</th>
                  <th className="text-left py-2.5 px-4 text-[var(--text-muted)] font-medium">Provider</th>
                  <th className="text-right py-2.5 px-4 text-[var(--text-muted)] font-medium">Prompt</th>
                  <th className="text-right py-2.5 px-4 text-[var(--text-muted)] font-medium">Output</th>
                  <th className="text-right py-2.5 px-4 text-[var(--text-muted)] font-medium">费用</th>
                  <th className="text-right py-2.5 px-4 text-[var(--text-muted)] font-medium">延迟</th>
                  <th className="text-right py-2.5 px-4 text-[var(--text-muted)] font-medium">状态</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 && <tr><td colSpan={8} className="py-10 text-center text-[var(--text-muted)]">暂无调用记录</td></tr>}
                {logs.map((l, i) => (
                  <tr key={i} className="border-t border-[var(--border)]/40 hover:bg-[var(--surface)]/40">
                    <td className="py-2.5 px-4 text-[var(--text-muted)]">{formatTime(l.created_at)}</td>
                    <td className="py-2.5 px-4 font-mono text-xs text-brand-400">{l.model}</td>
                    <td className="py-2.5 px-4 text-[var(--text-muted)] capitalize">{l.provider}</td>
                    <td className="py-2.5 px-4 text-right text-[var(--text-muted)]">{l.prompt_tokens.toLocaleString()}</td>
                    <td className="py-2.5 px-4 text-right text-[var(--text-muted)]">{l.completion_tokens.toLocaleString()}</td>
                    <td className="py-2.5 px-4 text-right text-yellow-400">${l.cost.toFixed(4)}</td>
                    <td className="py-2.5 px-4 text-right text-[var(--text-muted)]">{l.latency_ms}ms</td>
                    <td className="py-2.5 px-4 text-right">
                      <span className={`text-xs px-1.5 py-0.5 rounded ${l.status_code === 200 ? 'text-green-400 bg-green-400/10' : 'text-red-400 bg-red-400/10'}`}>{l.status_code}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}