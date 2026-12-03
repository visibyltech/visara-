export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }
  const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 4096) : '';
  if (!text) return res.status(400).json({ error: 'There is no response text to speak.' });
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'OpenAI voice is not configured on the server.' });

  try {
    // Use the dedicated Audio Speech API for reliable replay playback.
    const upstream = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'gpt-4o-mini-tts',
        voice: 'marin',
        input: text,
        response_format: 'wav',
        instructions: 'Speak the provided text exactly as written. Use a warm, articulate, natural executive-assistant voice. Speak clearly at a natural pace.',
      }),
      signal: AbortSignal.timeout(45000),
    });
    if (!upstream.ok) {
      const detail = await upstream.text();
      console.error('VISARA OpenAI speech API failed:', upstream.status, detail.slice(0, 1000));
      let message = 'OpenAI could not generate speech.';
      try { message = JSON.parse(detail)?.error?.message || message; } catch {}
      return res.status(upstream.status >= 500 ? 502 : upstream.status).json({ error: message });
    }
    const audio = Buffer.from(await upstream.arrayBuffer());
    if (!audio.length) return res.status(502).json({ error: 'OpenAI returned an empty audio file.' });
    return res.status(200).json({ audioBase64: audio.toString('base64'), voice: 'marin', mimeType: 'audio/wav' });
  } catch (error) {
    console.error('VISARA OpenAI speech generation failed:', error);
    return res.status(502).json({ error: error instanceof Error ? error.message : 'Speech generation failed.' });
  }
}
