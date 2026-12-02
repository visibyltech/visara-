import WebSocket from 'ws';

function pcmToWav(pcm: Buffer, sampleRate = 24000): Buffer {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

async function generateSpeech(text: string, apiKey: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket('wss://api.openai.com/v1/realtime?model=gpt-realtime-2.1', {
      headers: { Authorization: 'Bearer ' + apiKey },
    });
    const chunks: Buffer[] = [];
    let configured = false;
    let settled = false;
    const timer = setTimeout(() => finish(new Error('OpenAI voice generation timed out.')), 40000);
    const finish = (error?: Error, audio?: Buffer) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { socket.close(); } catch {}
      if (error) reject(error);
      else if (audio && audio.length) resolve(audio);
      else reject(new Error('OpenAI returned no speech audio.'));
    };

    socket.on('open', () => {
      socket.send(JSON.stringify({
        type: 'session.update',
        session: {
          type: 'realtime',
          model: 'gpt-realtime-2.1',
          output_modalities: ['audio'],
          instructions: 'Speak the provided text exactly as written. Use a warm, articulate, natural executive-assistant voice. Speak clearly at a natural pace.',
          audio: {
            output: {
              format: { type: 'audio/pcm', rate: 24000 },
              voice: 'marin',
            },
          },
        },
      }));
    });

    socket.on('message', (raw) => {
      try {
        const event = JSON.parse(raw.toString()) as any;
        if (event.type === 'error') {
          finish(new Error(event.error?.message || 'OpenAI Realtime speech generation failed.'));
          return;
        }
        if (event.type === 'session.updated' && !configured) {
          configured = true;
          socket.send(JSON.stringify({
            type: 'conversation.item.create',
            item: {
              type: 'message',
              role: 'user',
              content: [{ type: 'input_text', text }],
            },
          }));
          socket.send(JSON.stringify({
            type: 'response.create',
            response: { output_modalities: ['audio'] },
          }));
        }
        if (event.type === 'response.output_audio.delta' && typeof event.delta === 'string') {
          chunks.push(Buffer.from(event.delta, 'base64'));
        }
        if (event.type === 'response.done') finish(undefined, Buffer.concat(chunks));
      } catch (error) {
        finish(error instanceof Error ? error : new Error('Could not read OpenAI speech response.'));
      }
    });

    socket.on('error', (error) => finish(error instanceof Error ? error : new Error('OpenAI voice connection failed.')));
    socket.on('close', () => {
      if (!settled) finish(new Error('OpenAI voice connection closed before speech was complete.'));
    });
  });
}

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
    const pcm = await generateSpeech(text, apiKey);
    const wav = pcmToWav(pcm);
    return res.status(200).json({
      audioBase64: wav.toString('base64'),
      voice: 'marin',
      mimeType: 'audio/wav',
    });
  } catch (error) {
    console.error('VISARA OpenAI Realtime TTS failed:', error);
    return res.status(502).json({ error: error instanceof Error ? error.message : 'Speech generation failed.' });
  }
}
