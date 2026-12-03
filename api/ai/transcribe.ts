export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }
  const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64 : '';
  const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.split(';')[0] : 'audio/wav';
  if (!audioBase64) return res.status(400).json({ error: 'No voice recording was received.' });
  if (audioBase64.length > 15000000) return res.status(413).json({ error: 'The recording is too large. Please record a shorter command.' });
  if (!/^audio\/(wav|mp3|mpeg|ogg|flac|m4a|aac|webm)$/i.test(mimeType)) return res.status(400).json({ error: 'This recording format is not supported.' });
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'Gemini voice recognition is not configured. Add GEMINI_API_KEY from Google AI Studio.' });
  try {
    const upstream = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [
          { text: 'Transcribe the spoken words in this audio accurately. Return only the transcription, without commentary. If no speech is audible, return an empty string.' },
          { inline_data: { mime_type: mimeType, data: audioBase64 } },
        ] }],
        generationConfig: { temperature: 0, maxOutputTokens: 1200 },
      }),
      signal: AbortSignal.timeout(45000),
    });
    const payload = await upstream.json() as any;
    if (!upstream.ok) {
      console.error('VISARA Gemini transcription failed:', upstream.status, payload?.error?.status || 'unknown');
      return res.status(upstream.status >= 500 ? 502 : upstream.status).json({ error: payload?.error?.message || 'Gemini could not transcribe this recording.' });
    }
    const transcript = (payload?.candidates?.[0]?.content?.parts || []).map((part: any) => part.text || '').join('').trim();
    if (!transcript) return res.status(422).json({ error: 'No clear speech was detected. Please try again.' });
    return res.status(200).json({ transcript });
  } catch (error) {
    console.error('VISARA Gemini transcription error:', error);
    return res.status(502).json({ error: error instanceof Error ? error.message : 'Voice transcription failed.' });
  }
}
