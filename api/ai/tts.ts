export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text) return res.status(400).json({ error: 'There is no response text to speak.' });
  if (text.length > 8000) return res.status(413).json({ error: 'The response is too long to speak at once.' });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'Gemini voice is not configured. Add GEMINI_API_KEY in Vercel.' });

  try {
    const upstream = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'Read the following response aloud in a warm, natural, clear, friendly female voice. Use a gentle conversational tone, not a robotic or exaggerated delivery. Text: ' + text }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
        },
      }),
    });

    const payload = await upstream.json() as any;
    if (!upstream.ok) {
      console.error('VISARA Gemini TTS failed:', upstream.status, payload?.error?.message || 'unknown');
      return res.status(502).json({ error: payload?.error?.message || 'Gemini could not generate the spoken reply.' });
    }

    const audioPart = (payload?.candidates?.[0]?.content?.parts || []).find((part: any) => part.inlineData?.data || part.inline_data?.data);
    const audioData = audioPart?.inlineData?.data || audioPart?.inline_data?.data;
    const mimeType = audioPart?.inlineData?.mimeType || audioPart?.inline_data?.mime_type || 'audio/L16;rate=24000';
    if (!audioData) return res.status(502).json({ error: 'Gemini did not return audio for this response.' });

    const pcm = Buffer.from(audioData, 'base64');
    const rateMatch = mimeType.match(/rate=(\d+)/i);
    const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
    const wav = Buffer.alloc(44 + pcm.length);
    wav.write('RIFF', 0);
    wav.writeUInt32LE(36 + pcm.length, 4);
    wav.write('WAVE', 8);
    wav.write('fmt ', 12);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(sampleRate, 24);
    wav.writeUInt32LE(sampleRate * 2, 28);
    wav.writeUInt16LE(2, 32);
    wav.writeUInt16LE(16, 34);
    wav.write('data', 36);
    wav.writeUInt32LE(pcm.length, 40);
    pcm.copy(wav, 44);

    return res.status(200).json({ audioBase64: wav.toString('base64'), voice: 'Kore' });
  } catch (error) {
    console.error('VISARA Gemini TTS error:', error);
    return res.status(502).json({ error: error instanceof Error ? error.message : 'Voice generation failed.' });
  }
}
