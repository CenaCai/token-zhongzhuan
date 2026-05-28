import { NextRequest, NextResponse } from 'next/server';
import { createUser } from '@/lib/db.server';

// POST /api/admin/register → create a new user account, return apiKey
export async function POST(_req: NextRequest) {
  try {
    const user = createUser(parseInt(process.env.DEFAULT_CREDIT ?? '500'));
    return NextResponse.json({ apiKey: user.apiKey }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Registration failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}