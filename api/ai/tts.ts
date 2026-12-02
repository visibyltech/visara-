function pcmToWav(pcm: Buffer, sampleRate = 24000): Buffer {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0); header.writeUInt32LE(36 + pcm.length, 4); header.write('WAVE', 8);
  header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22); header.writeUInt32LE(sampleRate, 24); header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34); header.write('data', 36); header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Method not allowed.' }); }
  const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 5000) : '';
  if (!text) return res.status(400).json({ error: 'There is no response text to speak.' });
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'Gemini voice is not configured on the server.' });

  try {
    // Use the documented Gemini TTS REST payload directly to avoid SDK field-name
    // translation issues around generationConfig.speechConfig.
    const response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-tts:generateContent',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `Read this response naturally and warmly, with a friendly female voice. Do not add, omit, or summarize words: ${text}` }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
            },
          },
        }),
      }
    );
    const payload = await response.json() as any;
    if (!response.ok) {
      console.error('Gemini TTS API error:', payload);
      const message = payload?.error?.message || 'Gemini voice generation failed.';
      return res.status(response.status >= 500 ? 502 : response.status).json({ error: message });
    }
    const encoded = payload?.candidates?.[0]?.content?.parts?.find((part: any) => part.inlineData?.data)?.inlineData?.data;
    if (!encoded) throw new Error('Gemini did not return audio data.');
    const raw = Buffer.from(encoded, 'base64');
    const wav = pcmToWav(raw, 24000);
    return res.status(200).json({ audioBase64: wav.toString('base64'), voice: 'Kore' });
  } catch (error) {
    console.error('VISARA TTS failed:', error);
    return res.status(502).json({ error: error instanceof Error ? error.message : 'Gemini voice generation failed.' });
  }
}
