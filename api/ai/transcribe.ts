export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }
  const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64 : '';
  const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.split(';')[0] : 'audio/webm';
  if (!audioBase64) return res.status(400).json({ error: 'No voice recording was received.' });
  if (audioBase64.length > 15000000) return res.status(413).json({ error: 'The recording is too large. Please record a shorter command.' });
  if (!/^(audio\/(webm|mp4|mpeg|mp3|wav|ogg|flac|m4a|aac)|video\/webm)$/i.test(mimeType)) {
    return res.status(400).json({ error: 'This recording format is not supported. Please try recording again.' });
  }
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'OpenAI voice recognition is not configured on the server.' });
  try {
    const form = new FormData();
    form.append('file', new Blob([Buffer.from(audioBase64, 'base64')], { type: mimeType }), 'visara-recording.' + (mimeType.includes('webm') ? 'webm' : mimeType.includes('mp4') ? 'm4a' : mimeType.includes('wav') ? 'wav' : 'audio'));
    form.append('model', 'gpt-transcribe');
    const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + apiKey },
      body: form,
      signal: AbortSignal.timeout(45000),
    });
    const payload = await response.json() as any;
    if (!response.ok) {
      console.error('OpenAI transcription API error:', response.status, payload?.error);
      return res.status(response.status >= 500 ? 502 : response.status).json({ error: payload?.error?.message || 'OpenAI could not transcribe this recording.' });
    }
    const transcript = String(payload?.text || '').trim();
    if (!transcript) return res.status(422).json({ error: 'No clear speech was detected. Please try again.' });
    return res.status(200).json({ transcript });
  } catch (error) {
    console.error('VISARA OpenAI transcription failed:', error);
    return res.status(502).json({ error: error instanceof Error ? error.message : 'Voice transcription failed.' });
  }
}
