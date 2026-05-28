import { NextRequest, NextResponse } from 'next/server';
import { getUserByApiKey, deductBalance, logUsage } from '@/lib/db.server';
import { routeRequest } from '@/lib/router';
import { calcCost } from '@/lib/pricing';

const ChatCompletionSchema = {
  parse(body: unknown) {
    const b = body as Record<string, unknown>;
    if (typeof b.model !== 'string' || !b.model) throw new Error('Invalid model');
    return b;
  },
};

export async function POST(req: NextRequest) {
  const startMs = Date.now();

  // ── Auth ────────────────────────────────────────────────────────────────
  const rawAuth = req.headers.get('authorization') ?? req.headers.get('x-api-key') ?? '';
  const apiKey = rawAuth.startsWith('Bearer ') ? rawAuth.slice(7).trim() : rawAuth.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: { message: 'Missing API key', type: 'authentication_error', code: 'missing_api_key' } },
      { status: 401 }
    );
  }

  const user = getUserByApiKey(apiKey);
  if (!user) {
    return NextResponse.json(
      { error: { message: 'Invalid API key', type: 'authentication_error', code: 'invalid_api_key' } },
      { status: 401 }
    );
  }
  if (!user.is_active) {
    return NextResponse.json(
      { error: { message: 'API key is disabled', type: 'invalid_request_error', code: 'disabled_key' } },
      { status: 403 }
    );
  }

  // ── Parse request ───────────────────────────────────────────────────────
  let body: Record<string, unknown>;
  try {
    body = ChatCompletionSchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: { message: 'Invalid request body', type: 'invalid_request_error' } }, { status: 400 });
  }

  const model = body.model as string;
  const stream = body.stream === true;
  const maxTokens = (body.max_tokens ?? body.maxTokens ?? 4096) as number;
  const messages = (body.messages ?? []) as { role: string; content: unknown }[];

  // ── Route ───────────────────────────────────────────────────────────────
  const route = routeRequest(model);

  // ── Build upstream payload ─────────────────────────────────────────────
  const upstreamPayload: Record<string, unknown> = {
    model: route.model,
    messages,
    max_tokens: maxTokens,
    ...(body.temperature !== undefined ? { temperature: body.temperature } : {}),
    ...(body.top_p !== undefined ? { top_p: body.top_p } : {}),
    ...(body.stop ? { stop: body.stop } : {}),
  };

  // ── Stream path ────────────────────────────────────────────────────────
  if (stream) {
    return handleStream(req, route, upstreamPayload, user, startMs);
  }

  // ── Non-stream path ───────────────────────────────────────────────────
  let upstreamRes: Response;
  try {
    upstreamRes = await fetch(route.upstreamPath, {
      method: 'POST',
      headers: route.headers,
      body: JSON.stringify(upstreamPayload),
      redirect: 'error',
      signal: AbortSignal.timeout(120_000),
    });
  } catch (err) {
    const latencyMs = Date.now() - startMs;
    logUsage({
      user_id: user.id, api_key_id: '', model, provider: route.provider,
      prompt_tokens: 0, completion_tokens: 0, total_tokens: 0,
      cost_cents: 0, latency_ms: latencyMs, status_code: 502,
    });
    return NextResponse.json(
      { error: { message: 'Upstream request failed', type: 'upstream_error' } },
      { status: 502 }
    );
  }

  const latencyMs = Date.now() - startMs;
  const upstreamData = await upstreamRes.json();
  const status = upstreamRes.status;

  // Extract usage
  const usage = (upstreamData as Record<string, unknown>)?.usage as Record<string, number> | undefined;
  const promptTokens = usage?.prompt_tokens ?? usage?.input_tokens ?? 0;
  const completionTokens = usage?.completion_tokens ?? usage?.output_tokens ?? 0;
  const totalTokens = usage?.total_tokens ?? (promptTokens + completionTokens);
  const costCents = calcCost(promptTokens, completionTokens, model);

  // Log
  logUsage({
    user_id: user.id, api_key_id: '', model, provider: route.provider,
    prompt_tokens: promptTokens, completion_tokens: completionTokens, total_tokens: totalTokens,
    cost_cents: costCents, latency_ms: latencyMs, status_code: status,
  });

  // Balance check
  if (costCents > 0 && user.balance < costCents) {
    return NextResponse.json(
      {
        error: {
          message: `Insufficient balance. Cost: $${(costCents / 100).toFixed(4)}, Balance: $${(user.balance / 100).toFixed(4)}`,
          type: 'insufficient_balance',
          code: 'balance_exceeded',
        },
      },
      { status: 402 }
    );
  }

  if (costCents > 0) deductBalance(user.id, costCents);

  return NextResponse.json(upstreamData, { status }).setHeaders({
    'X-Generation-Id': `gen_${Date.now()}`,
    'X-Provider': route.provider,
    'X-Request-Latency-Ms': String(latencyMs),
  });
}

// ── Streaming ───────────────────────────────────────────────────────────

async function handleStream(
  req: NextRequest,
  route: ReturnType<typeof routeRequest>,
  upstreamPayload: Record<string, unknown>,
  user: { id: string; balance: number },
  startMs: number,
) {
  const encoder = new TextEncoder();
  const userId = user.id;

  const upstreamRes = await fetch(route.upstreamPath, {
    method: 'POST',
    headers: { ...route.headers, 'Accept': 'text/event-stream' },
    body: JSON.stringify({ ...upstreamPayload, stream: true }),
    signal: AbortSignal.timeout(300_000),
  });

  if (!upstreamRes.ok) {
    const text = await upstreamRes.text();
    return NextResponse.json({ error: { message: text || 'Upstream error', type: 'upstream_error' } }, { status: 502 });
  }

  const stream = new ReadableStream({
    async start(controller) {
      const reader = upstreamRes.body!.getReader();
      let buffer = '';

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = new TextDecoder().decode(value, { stream: true });
          buffer += chunk;

          const lines = (buffer).split('\n');
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            const data = line.slice(6).trim();
            if (!data || data === '[DONE]') continue;
            try {
              controller.enqueue(encoder.encode(line + '\n'));
            } catch { /* ignore */ }
          }
        }
        if (buffer.trim()) controller.enqueue(encoder.encode('data: ' + buffer.trim() + '\n\n'));
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
      } catch (err) {
        console.error('[stream-error]', err);
      } finally {
        const latencyMs = Date.now() - startMs;
        logUsage({
          user_id: userId, api_key_id: '', model: route.model, provider: route.provider,
          prompt_tokens: 0, completion_tokens: 0, total_tokens: 0,
          cost_cents: 0, latency_ms: latencyMs, status_code: 200,
        });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'X-Accel-Buffering': 'no',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}