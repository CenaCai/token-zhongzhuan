import Link from 'next/link';
import { Zap, Key, BarChart2, PlayCircle } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col">

      {/* Header */}
      <header className="border-b border-[var(--border)] px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-brand-600 flex items-center justify-center">
            <Zap size={16} className="text-white" />
          </div>
          <span className="font-semibold text-white text-lg">Token中转站</span>
        </div>
        <nav className="flex gap-4">
          <Link href="/dashboard" className="text-sm text-[var(--text-muted)] hover:text-white transition-colors">控制台</Link>
          <Link href="/playground" className="text-sm text-[var(--text-muted)] hover:text-white transition-colors">Playground</Link>
        </nav>
      </header>

      {/* Hero */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-20 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-brand-600/30 bg-brand-600/10 text-brand-400 text-sm mb-6">
          <Zap size={12} />
          多模型聚合 · 按量计费 · 即开即用
        </div>

        <h1 className="text-5xl font-bold text-white mb-4 max-w-2xl leading-tight">
          一个 API Key<br />调用所有大模型
        </h1>

        <p className="text-lg text-[var(--text-muted)] mb-10 max-w-xl">
          统一入口，聚合 OpenAI · Claude · DeepSeek · Gemini，<br />
          按 token 用量计费，无需管理多个平台账号。
        </p>

        <div className="flex gap-4">
          <Link
            href="/dashboard"
            className="px-6 py-3 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-medium transition-colors"
          >
            立即使用
          </Link>
          <Link
            href="/playground"
            className="px-6 py-3 rounded-lg border border-[var(--border)] hover:border-brand-500 text-white font-medium transition-colors"
          >
            在线试用
          </Link>
        </div>

        {/* Feature cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-20 max-w-3xl w-full">
          {[
            { icon: Key, title: '统一鉴权', desc: '一个平台 Key，路由到多个上游 Provider，自动适配各平台协议' },
            { icon: BarChart2, title: '按量计费', desc: '毫秒级精确计费，按 token 扣余额，支持余额预警' },
            { icon: PlayCircle, title: '全协议兼容', desc: 'OpenAI · Anthropic · DeepSeek · Google Gemini 协议全覆盖' },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="p-5 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-left">
              <div className="w-9 h-9 rounded-lg bg-brand-600/20 flex items-center justify-center mb-3">
                <Icon size={18} className="text-brand-400" />
              </div>
              <div className="font-medium text-white mb-1">{title}</div>
              <div className="text-sm text-[var(--text-muted)]">{desc}</div>
            </div>
          ))}
        </div>

        {/* Pricing hint */}
        <div className="mt-12 text-sm text-[var(--text-muted)]">
          <span className="text-[var(--text)] font-medium">GPT-4o-mini</span> 输入 $0.15 / M &nbsp;
          <span className="text-[var(--text)] font-medium">Claude 3.5 Sonnet</span> 输入 $1.50 / M
        </div>
      </main>
    </div>
  );
}