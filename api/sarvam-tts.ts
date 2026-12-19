// Vercel Serverless Proxy for Sarvam AI Text-to-Speech (Bulbul v4 Flash)
// Allows keeping SARVAM_API_KEY private in Vercel Environment Variables.

export async function GET(): Promise<Response> {
  const apiKey = (
    process.env.SARVAM_API_KEY ||
    process.env.VITE_SARVAM_API_KEY ||
    ''
  ).trim();

  return new Response(JSON.stringify({ configured: apiKey.length > 0 }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function POST(request: Request): Promise<Response> {
  const apiKey = (
    process.env.SARVAM_API_KEY ||
    process.env.VITE_SARVAM_API_KEY ||
    ''
  ).trim();

  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'SARVAM_API_KEY not configured on server' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await request.text();
    const upstream = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': apiKey,
      },
      body,
    });

    const data = await upstream.text();
    return new Response(data, {
      status: upstream.status,
      headers: {
        'Content-Type': upstream.headers.get('Content-Type') || 'application/json',
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Sarvam TTS proxy error' }),
      { status: 502, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
