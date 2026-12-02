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
    const response = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'gpt-4o-mini-tts',
        voice: 'marin',
        input: text,
        instructions: 'Read naturally in a warm, articulate, confident executive-assistant voice. Speak clearly and at a natural pace.',
        response_format: 'wav',
      }),
      signal: AbortSignal.timeout(45000),
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({})) as any;
      console.error('OpenAI TTS API error:', response.status, payload?.error);
      return res.status(response.status >= 500 ? 502 : response.status).json({ error: payload?.error?.message || 'OpenAI could not generate the voice response.' });
    }
    const audio = Buffer.from(await response.arrayBuffer());
    return res.status(200).json({ audioBase64: audio.toString('base64'), voice: 'marin', mimeType: 'audio/wav' });
  } catch (error) {
    console.error('VISARA OpenAI TTS failed:', error);
    return res.status(502).json({ error: error instanceof Error ? error.message : 'Speech generation failed.' });
  }
}
