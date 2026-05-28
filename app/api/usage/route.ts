import { NextRequest, NextResponse } from 'next/server';
import { getUserByApiKey, getUsageLogs } from '@/lib/db.server';

export async function GET(req: NextRequest) {
  const rawAuth = req.headers.get('authorization') ?? req.headers.get('x-api-key') ?? '';
  const apiKey = rawAuth.startsWith('Bearer ') ? rawAuth.slice(7).trim() : rawAuth.trim();

  if (!apiKey) {
    return NextResponse.json({ error: { message: 'Missing API key' } }, { status: 401 });
  }

  const user = getUserByApiKey(apiKey);
  if (!user) {
    return NextResponse.json({ error: { message: 'Invalid API key' } }, { status: 401 });
  }

  const limit = Math.min(parseInt(req.nextUrl.searchParams.get('limit') ?? '100'), 500);
  const logs = getUsageLogs(user.id, limit);

  return NextResponse.json({
    logs: logs.map((l) => ({
      id: l.id,
      model: l.model,
      provider: l.provider,
      prompt_tokens: l.prompt_tokens,
      completion_tokens: l.completion_tokens,
      total_tokens: l.total_tokens,
      cost: l.cost_cents / 100,
      latency_ms: l.latency_ms,
      status_code: l.status_code,
      created_at: new Date(l.created_at).toISOString(),
    })),
    total: logs.length,
  });
}