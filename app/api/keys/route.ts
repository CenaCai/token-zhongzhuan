import { NextRequest, NextResponse } from 'next/server';
import { getUserByApiKey, createApiKey, getApiKeysByUser } from '@/lib/db.server';

// GET /api/keys  → list user's API keys
// POST /api/keys → create a new API key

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

  const keys = getApiKeysByUser(user.id);
  return NextResponse.json({
    keys: keys.map((k) => ({
      id: k.id,
      name: k.name,
      created_at: new Date(k.created_at).toISOString(),
      last_used_at: k.last_used_at ? new Date(k.last_used_at).toISOString() : null,
    })),
    total: keys.length,
  });
}

export async function POST(req: NextRequest) {
  const rawAuth = req.headers.get('authorization') ?? req.headers.get('x-api-key') ?? '';
  const apiKey = rawAuth.startsWith('Bearer ') ? rawAuth.slice(7).trim() : rawAuth.trim();

  if (!apiKey) {
    return NextResponse.json({ error: { message: 'Missing API key' } }, { status: 401 });
  }

  const user = getUserByApiKey(apiKey);
  if (!user) {
    return NextResponse.json({ error: { message: 'Invalid API key' } }, { status: 401 });
  }

  const { name } = await req.json() as { name?: string };
  if (!name) {
    return NextResponse.json({ error: { message: 'name is required' } }, { status: 400 });
  }

  const key = createApiKey(user.id, name);
  return NextResponse.json({ id: key.id, name: key.name, created_at: new Date(key.createdAt).toISOString() }, { status: 201 });
}