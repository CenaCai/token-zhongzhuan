import { NextRequest, NextResponse } from 'next/server';
import { getUserByApiKey } from '@/lib/db.server';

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

  return NextResponse.json({
    success: true,
    data: {
      currency: 'usd',
      total_credits: user.balance / 100,
      top_up_credits: 0,
      bonus_credits: user.balance / 100,
    },
  });
}