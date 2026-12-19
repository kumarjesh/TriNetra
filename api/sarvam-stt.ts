// Vercel Serverless Proxy for Sarvam AI Speech-to-Text (Saaras v4)
// Allows keeping SARVAM_API_KEY private in Vercel Environment Variables.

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
    const formData = await request.formData();
    const upstream = await fetch('https://api.sarvam.ai/speech-to-text', {
      method: 'POST',
      headers: {
        'api-subscription-key': apiKey,
      },
      body: formData,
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
      JSON.stringify({ error: err instanceof Error ? err.message : 'Sarvam STT proxy error' }),
      { status: 502, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
