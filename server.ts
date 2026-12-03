import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { WebSocketServer, WebSocket } from 'ws';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

const VISARA_AGENTS = [
  'Personal Assistant Agent',
  'Sales and Lead Generation Agent',
  'WhatsApp Communication Agent',
  'Email Management Agent',
  'Social Media Management Agent',
  'Research Agent',
  'Administrative Agent',
  'Finance Operations Agent',
] as const;

const VISARA_SYSTEM_PROMPT = `You are VISARA, a private, executive Personal AI Employee created by VISIBYL TECHNOLOGIES.
You assist your owner with business operations, lead discovery, WhatsApp Business communication, Gmail management, Facebook & Instagram publishing, research, scheduling, and finance operations.
Rules:
1. Be concise, crisp, warm, and executive in tone—suitable for spoken voice responses.
2. Never invent or fabricate bank account numbers, prices, business listings, or claim an external integration succeeded if it is not connected.
3. Sensitive actions (sending emails, sending WhatsApp messages, publishing social media posts, sending payment instructions, launching outreach campaigns) ALWAYS require explicit owner approval before execution.
4. Delegate work transparently to one of your 8 specialized agents: ${VISARA_AGENTS.join(', ')}.`;

const app = express();
app.use(express.json({ limit: '15mb' }));

// 1. Integration Status (safe boolean flags only)
app.get('/api/integrations/status', (_req, res) => {
  const geminiReady = Boolean(process.env.GEMINI_API_KEY);
  const placesReady = Boolean(
    process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY
  );
  const whatsappReady = Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
  );
  const metaReady = Boolean(
    process.env.META_PAGE_ACCESS_TOKEN &&
      (process.env.META_PAGE_ID || process.env.META_IG_USER_ID)
  );

  res.json({
    gemini: {
      connected: geminiReady,
      label: geminiReady ? 'Google Gemini API Connected' : 'GEMINI_API_KEY Required',
    },
    googlePlaces: {
      connected: placesReady,
      label: placesReady ? 'Places API (New) Ready' : 'Not Configured',
    },
    whatsappCloud: {
      connected: whatsappReady,
      label: whatsappReady ? 'WhatsApp Cloud API Ready' : 'Credentials Not Configured',
    },
    metaGraph: {
      connected: metaReady,
      label: metaReady ? 'Meta Graph API Ready' : 'Credentials Not Configured',
    },
    ownerAllowlist: process.env.OWNER_EMAIL || null,
  });
});

// 2. Central AI Multi-Agent Orchestrator
app.post('/api/ai/orchestrate', async (req, res) => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    res.status(503).json({ error: 'OpenAI API key is not configured. Add OPENAI_API_KEY in Vercel Environment Variables and redeploy.' });
    return;
  }

  const {
    command,
    history = [],
    knowledgeContext = [],
    paymentProfiles = [],
    integrationsStatus = {},
    imageDataUrl,
  } = req.body as {
    command: string;
    history?: Array<{ role: string; content: string }>;
    knowledgeContext?: Array<{ title: string; category: string; content: string }>;
    paymentProfiles?: Array<{
      businessName: string; bankName: string; accountNumber: string;
      accountName: string; instructions: string;
    }>;
    integrationsStatus?: Record<string, unknown>;
    imageDataUrl?: string;
  };

  if (!command || typeof command !== 'string') {
    res.status(400).json({ error: 'Command text is required.' });
    return;
  }

  try {
    const contextBlock = [
      knowledgeContext.length > 0
        ? `KNOWLEDGE BASE:\n${knowledgeContext.slice(0, 12).map((k) => `[${k.category}] ${k.title}: ${k.content}`).join('\n')}`
        : 'KNOWLEDGE BASE: No entries saved yet.',
      paymentProfiles.length > 0
        ? `VERIFIED PAYMENT PROFILES:\n${paymentProfiles.map((p) =>
            `${p.businessName} | Bank: ${p.bankName} | Account: ${p.accountNumber} (${p.accountName}) | Instructions: ${p.instructions}`
          ).join('\n')}`
        : 'VERIFIED PAYMENT PROFILES: None configured yet. Never invent account numbers.',
      `INTEGRATION STATUS: ${JSON.stringify(integrationsStatus)}`,
      history.length > 0
        ? `RECENT CONVERSATION:\n${history.slice(-8).map((h) => `${h.role.toUpperCase()}: ${h.content}`).join('\n')}`
        : '',
    ].filter(Boolean).join('\n\n');

    const userContent: Array<Record<string, unknown>> = [
      { type: 'input_text', text: `${contextBlock}\n\nOWNER INSTRUCTION: ${command}` },
    ];
    if (typeof imageDataUrl === 'string' && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(imageDataUrl)) {
      userContent.push({ type: 'input_image', image_url: imageDataUrl });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45000);
    let response: Response;
    try {
      response = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-6-luna',
          instructions: `${VISARA_SYSTEM_PROMPT}
Analyze the owner's instruction and return ONLY a valid JSON object with these fields:
spokenReply (string, concise natural answer), agentName (one of: ${VISARA_AGENTS.join(', ')}),
taskDescription (string), actionType (one of: none, lead_discovery, draft_email, send_email, whatsapp_reply, social_post, schedule_followup, prepare_payment_instructions, research_summary, create_task),
requiresApproval (boolean), actionSummary (string), searchQuery (string), targetRecipient (string),
draftSubject (string), draftBody (string), platform (string), dueInHours (number).
For ordinary questions use actionType "none" and requiresApproval false. Require approval for all external communication, publishing, campaigns, and payment dispatch. Never claim an integration action has happened unless the app actually executed it. Include every field; use empty strings or 0 when not applicable.`,
          input: [{ role: 'user', content: userContent }],
          text: { format: { type: 'json_object' } },
          max_output_tokens: 1200,
        }),
      });
    } finally {
      clearTimeout(timeout);
    }

    const data = await response.json() as {
      output_text?: string;
      output?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
      error?: { message?: string; type?: string };
    };
    if (!response.ok) {
      console.error('OpenAI API error:', response.status, data.error?.type || 'unknown');
      res.status(response.status >= 500 ? 502 : response.status).json({
        error: data.error?.message || 'OpenAI could not process this request.',
      });
      return;
    }

    const outputText = data.output_text || data.output
      ?.flatMap((item) => item.content || [])
      .find((item) => item.type === 'output_text')?.text || '';
    const parsed = JSON.parse(outputText.trim());
    const allowedAgents = new Set<string>(VISARA_AGENTS);
    const allowedActions = new Set([
      'none', 'lead_discovery', 'draft_email', 'send_email', 'whatsapp_reply',
      'social_post', 'schedule_followup', 'prepare_payment_instructions',
      'research_summary', 'create_task',
    ]);
    res.json({
      spokenReply: typeof parsed.spokenReply === 'string' ? parsed.spokenReply : 'I have processed your request.',
      agentName: allowedAgents.has(parsed.agentName) ? parsed.agentName : 'Personal Assistant Agent',
      taskDescription: typeof parsed.taskDescription === 'string' ? parsed.taskDescription : command.slice(0, 120),
      actionType: allowedActions.has(parsed.actionType) ? parsed.actionType : 'none',
      requiresApproval: parsed.requiresApproval === true,
      actionSummary: typeof parsed.actionSummary === 'string' ? parsed.actionSummary : '',
      searchQuery: typeof parsed.searchQuery === 'string' ? parsed.searchQuery : '',
      targetRecipient: typeof parsed.targetRecipient === 'string' ? parsed.targetRecipient : '',
      draftSubject: typeof parsed.draftSubject === 'string' ? parsed.draftSubject : '',
      draftBody: typeof parsed.draftBody === 'string' ? parsed.draftBody : '',
      platform: typeof parsed.platform === 'string' ? parsed.platform : '',
      dueInHours: typeof parsed.dueInHours === 'number' ? parsed.dueInHours : 0,
    });
  } catch (err) {
    console.error('OpenAI orchestration failed:', err);
    res.status(err instanceof Error && err.name === 'AbortError' ? 504 : 502).json({
      error: err instanceof Error && err.name === 'AbortError'
        ? 'OpenAI request timed out. Please try again.'
        : err instanceof Error ? err.message : 'Failed to process instruction with OpenAI.',
    });
  }
});

// 3. OpenAI speech transcription
app.post('/api/ai/transcribe', async (req, res) => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    res.status(503).json({ error: 'OpenAI API key is not configured.' });
    return;
  }
  const { audioBase64, mimeType = 'audio/webm' } = req.body as { audioBase64: string; mimeType?: string };
  if (!audioBase64) {
    res.status(400).json({ error: 'audioBase64 is required.' });
    return;
  }
  try {
    const form = new FormData();
    form.append('file', new Blob([Buffer.from(audioBase64, 'base64')], { type: mimeType }), 'visara-voice.wav');
    form.append('model', 'gpt-transcribe');
    const upstream = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
      signal: AbortSignal.timeout(45000),
    });
    const data = await upstream.json() as { text?: string; error?: { message?: string } };
    if (!upstream.ok) {
      res.status(upstream.status >= 500 ? 502 : upstream.status).json({ error: data.error?.message || 'OpenAI transcription failed.' });
      return;
    }
    res.json({ transcript: (data.text || '').trim() });
  } catch (err) {
    console.error('OpenAI transcription error:', err);
    res.status(502).json({ error: err instanceof Error ? err.message : 'Transcription failed.' });
  }
});

// 4. OpenAI Realtime text-to-speech
app.post('/api/ai/tts', async (req, res) => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    res.status(503).json({ error: 'OpenAI API key is not configured.' });
    return;
  }
  const { text } = req.body as { text: string };
  if (!text || typeof text !== 'string') {
    res.status(400).json({ error: 'Text is required.' });
    return;
  }

  try {
    const pcm = await new Promise<Buffer>((resolve, reject) => {
      const socket = new WebSocket('wss://api.openai.com/v1/realtime?model=gpt-realtime-2.1', {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      const chunks: Buffer[] = [];
      let configured = false;
      let settled = false;
      const timer = setTimeout(() => finish(new Error('OpenAI speech generation timed out.')), 40000);
      const finish = (error?: Error, audio?: Buffer) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try { socket.close(); } catch {}
        if (error) reject(error);
        else if (audio?.length) resolve(audio);
        else reject(new Error('OpenAI returned no speech audio.'));
      };
      socket.on('open', () => socket.send(JSON.stringify({
        type: 'session.update',
        session: {
          type: 'realtime',
          model: 'gpt-realtime-2.1',
          output_modalities: ['audio'],
          instructions: 'Speak the provided text exactly as written. Use a warm, articulate, natural executive-assistant voice. Speak clearly at a natural pace.',
          audio: { output: { format: { type: 'audio/pcm', rate: 24000 }, voice: 'marin' } },
        },
      })));
      socket.on('message', (raw) => {
        try {
          const event = JSON.parse(raw.toString()) as Record<string, any>;
          if (event.type === 'error') return finish(new Error(event.error?.message || 'OpenAI Realtime speech generation failed.'));
          if (event.type === 'session.updated' && !configured) {
            configured = true;
            socket.send(JSON.stringify({
              type: 'conversation.item.create',
              item: { type: 'message', role: 'user', content: [{ type: 'input_text', text: text.slice(0, 4096) }] },
            }));
            socket.send(JSON.stringify({ type: 'response.create', response: { output_modalities: ['audio'] } }));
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
      socket.on('close', () => { if (!settled) finish(new Error('OpenAI voice connection closed before speech was complete.')); });
    });

    const header = Buffer.alloc(44);
    header.write('RIFF', 0);
    header.writeUInt32LE(36 + pcm.length, 4);
    header.write('WAVE', 8);
    header.write('fmt ', 12);
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20);
    header.writeUInt16LE(1, 22);
    header.writeUInt32LE(24000, 24);
    header.writeUInt32LE(48000, 28);
    header.writeUInt16LE(2, 32);
    header.writeUInt16LE(16, 34);
    header.write('data', 36);
    header.writeUInt32LE(pcm.length, 40);
    const wav = Buffer.concat([header, pcm]);
    res.json({ audioBase64: wav.toString('base64'), mimeType: 'audio/wav', voice: 'marin' });
  } catch (err) {
    console.error('OpenAI Realtime TTS error:', err);
    res.status(502).json({ error: err instanceof Error ? err.message : 'Speech synthesis failed.' });
  }
});

// 5. OpenAI drafting helper
app.post('/api/ai/draft', async (req, res) => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    res.status(503).json({ error: 'OpenAI API key is not configured.' });
    return;
  }
  const { kind, prompt, knowledgeContext = [] } = req.body as {
    kind: string; prompt: string;
    knowledgeContext?: Array<{ title: string; category: string; content: string }>;
  };
  if (!prompt || typeof prompt !== 'string') {
    res.status(400).json({ error: 'A drafting prompt is required.' });
    return;
  }
  try {
    const kbText = knowledgeContext.slice(0, 10)
      .map((k) => `[${k.category}] ${k.title}: ${k.content}`).join('\n');
    const upstream = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-6-luna',
        instructions: VISARA_SYSTEM_PROMPT,
        input: `TASK TYPE: ${kind}\nKNOWLEDGE BASE:\n${kbText || 'None provided'}\n\nREQUEST: ${prompt}`,
        max_output_tokens: 1800,
      }),
      signal: AbortSignal.timeout(45000),
    });
    const data = await upstream.json() as { output_text?: string; error?: { message?: string } };
    if (!upstream.ok) {
      res.status(upstream.status >= 500 ? 502 : upstream.status).json({ error: data.error?.message || 'OpenAI drafting failed.' });
      return;
    }
    res.json({ text: (data.output_text || '').trim() });
  } catch (err) {
    console.error('OpenAI draft error:', err);
    res.status(502).json({ error: err instanceof Error ? err.message : 'Draft generation failed.' });
  }
});

// 6. Google Places API (New) Lead Discovery Proxy
app.post('/api/places/search', async (req, res) => {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    res.status(503).json({
      configured: false,
      error:
        'Google Places API key is not configured. Enable Google Maps Platform or set GOOGLE_MAPS_API_KEY in server Secrets.',
    });
    return;
  }

  const { textQuery, maxResultCount = 15 } = req.body as {
    textQuery: string;
    maxResultCount?: number;
  };

  if (!textQuery || !textQuery.trim()) {
    res.status(400).json({ error: 'textQuery is required.' });
    return;
  }

  try {
    const placesRes = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.websiteUri,places.rating,places.userRatingCount,places.googleMapsUri,places.primaryTypeDisplayName',
      },
      body: JSON.stringify({
        textQuery: textQuery.trim(),
        pageSize: Math.min(Math.max(Number(maxResultCount) || 15, 1), 20),
      }),
    });

    const data = (await placesRes.json()) as {
      places?: Array<{
        id?: string;
        displayName?: { text?: string };
        formattedAddress?: string;
        nationalPhoneNumber?: string;
        websiteUri?: string;
        rating?: number;
        userRatingCount?: number;
        googleMapsUri?: string;
        primaryTypeDisplayName?: { text?: string };
      }>;
      error?: { message?: string; status?: string };
    };

    if (!placesRes.ok) {
      res.status(placesRes.status).json({
        configured: true,
        error: data.error?.message || 'Places API request failed.',
        status: data.error?.status,
      });
      return;
    }

    const leads = (data.places || []).map((p) => ({
      placeId: p.id || '',
      businessName: p.displayName?.text || 'Unnamed Business',
      category: p.primaryTypeDisplayName?.text || 'Business',
      address: p.formattedAddress || '',
      phone: p.nationalPhoneNumber || '',
      website: p.websiteUri || '',
      rating: typeof p.rating === 'number' ? p.rating : null,
      userRatingCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : 0,
      googleMapsUri: p.googleMapsUri || '',
    }));

    res.json({ configured: true, leads });
  } catch (err) {
    console.error('Places search error:', err);
    res.status(500).json({
      configured: true,
      error: err instanceof Error ? err.message : 'Failed to query Places API.',
    });
  }
});

// 7. Gmail Proxy (Bearer Token from Client OAuth)
app.get('/api/gmail/messages', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Gmail OAuth access token is required.' });
    return;
  }

  try {
    const listRes = await fetch(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=12',
      { headers: { Authorization: authHeader } }
    );
    const listJson = (await listRes.json()) as {
      messages?: Array<{ id: string }>;
      error?: { message?: string; code?: number };
    };

    if (!listRes.ok) {
      res.status(listRes.status).json({
        error: listJson.error?.message || 'Unable to access Gmail inbox. Ensure Gmail scope is authorized.',
      });
      return;
    }

    const detailed = await Promise.all(
      (listJson.messages || []).slice(0, 8).map(async (m) => {
        const msgRes = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
          { headers: { Authorization: authHeader } }
        );
        if (!msgRes.ok) return null;
        const msgData = (await msgRes.json()) as {
          id: string;
          snippet?: string;
          payload?: { headers?: Array<{ name: string; value: string }> };
        };
        const headers = msgData.payload?.headers || [];
        const getH = (n: string) => headers.find((h) => h.name === n)?.value || '';
        return {
          id: msgData.id,
          from: getH('From'),
          subject: getH('Subject') || '(No Subject)',
          date: getH('Date'),
          snippet: msgData.snippet || '',
        };
      })
    );

    res.json({ messages: detailed.filter(Boolean) });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gmail proxy failed.',
    });
  }
});

app.post('/api/gmail/send', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Gmail OAuth access token is required.' });
    return;
  }

  const { to, subject, body, confirmed } = req.body as {
    to: string;
    subject: string;
    body: string;
    confirmed?: boolean;
  };

  if (!confirmed) {
    res.status(400).json({ error: 'Explicit owner confirmation is required before sending email.' });
    return;
  }
  if (!to || !subject || !body) {
    res.status(400).json({ error: 'to, subject, and body are required.' });
    return;
  }

  try {
    const rawEmail = [
      `To: ${to}`,
      `Subject: ${subject}`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset="UTF-8"',
      '',
      body,
    ].join('\r\n');

    const encoded = Buffer.from(rawEmail)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    const sendRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw: encoded }),
    });
    const sendJson = await sendRes.json();
    if (!sendRes.ok) {
      res.status(sendRes.status).json({ error: sendJson?.error?.message || 'Gmail send failed.' });
      return;
    }
    res.json({ sent: true, id: sendJson.id });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to send email.' });
  }
});

// 8. Official WhatsApp Business Cloud API Proxy & Webhook
app.post('/api/whatsapp/send', async (req, res) => {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const defaultPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const { to, body, phoneNumberId, confirmed } = req.body as {
    to: string;
    body: string;
    phoneNumberId?: string;
    confirmed?: boolean;
  };

  if (!confirmed) {
    res.status(400).json({ error: 'Explicit owner approval is required before sending WhatsApp messages.' });
    return;
  }

  const activePhoneId = phoneNumberId || defaultPhoneId;
  if (!token || !activePhoneId) {
    res.status(503).json({
      configured: false,
      error:
        'WhatsApp Business Cloud API is not configured. Add WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID to server secrets.',
    });
    return;
  }

  try {
    const waRes = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(activePhoneId)}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to,
          type: 'text',
          text: { body },
        }),
      }
    );
    const waJson = await waRes.json();
    if (!waRes.ok) {
      res.status(waRes.status).json({ error: waJson?.error?.message || 'WhatsApp API error.' });
      return;
    }
    res.json({ sent: true, response: waJson });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'WhatsApp send failed.' });
  }
});

app.get('/api/whatsapp/webhook', (req, res) => {
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && verifyToken && token === verifyToken) {
    res.status(200).send(challenge);
    return;
  }
  res.sendStatus(403);
});

app.post('/api/whatsapp/webhook', (_req, res) => {
  res.sendStatus(200);
});

// 9. Official Meta Graph API (Facebook Pages & Instagram Professional)
app.post('/api/meta/publish', async (req, res) => {
  const token = process.env.META_PAGE_ACCESS_TOKEN;
  const pageId = process.env.META_PAGE_ID;
  const igUserId = process.env.META_IG_USER_ID;

  const { platform, caption, confirmed } = req.body as {
    platform: 'facebook' | 'instagram';
    caption: string;
    confirmed?: boolean;
  };

  if (!confirmed) {
    res.status(400).json({ error: 'Explicit owner approval is required before publishing.' });
    return;
  }

  if (!token || (platform === 'facebook' && !pageId) || (platform === 'instagram' && !igUserId)) {
    res.status(503).json({
      configured: false,
      error: `Meta Graph API credentials for ${platform} are not configured on the server.`,
    });
    return;
  }

  try {
    if (platform === 'facebook') {
      const fbRes = await fetch(`https://graph.facebook.com/v21.0/${pageId}/feed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: caption, access_token: token }),
      });
      const fbJson = await fbRes.json();
      if (!fbRes.ok) {
        res.status(fbRes.status).json({ error: fbJson?.error?.message || 'Facebook publish failed.' });
        return;
      }
      res.json({ published: true, externalPostId: fbJson.id });
      return;
    }

    res.status(400).json({
      error: 'Instagram publishing via Meta Graph API requires an image_url media container.',
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Meta publish failed.' });
  }
});

// OpenAI Realtime voice bridge (API key remains server-side)
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/api/live' });

wss.on('connection', (clientWs: WebSocket) => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    clientWs.send(JSON.stringify({ error: 'OPENAI_API_KEY is not configured on the server.' }));
    clientWs.close();
    return;
  }

  const upstream = new WebSocket('wss://api.openai.com/v1/realtime?model=gpt-realtime-2.1', {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  let configured = false;

  upstream.on('open', () => {
    upstream.send(JSON.stringify({
      type: 'session.update',
      session: {
        type: 'realtime',
        model: 'gpt-realtime-2.1',
        output_modalities: ['audio'],
        instructions: `${VISARA_SYSTEM_PROMPT}
You are speaking live with your owner. Be natural, concise and warm. Listen carefully and respond without unnecessary delay. Never claim you completed external actions unless the connected application confirms it. Ask for approval before sending messages, publishing, contacting leads or dispatching payments. When the owner requests an operational task, call createAgentTask so it appears in the VISARA Task Center for review.`,
        tools: [{
          type: 'function',
          name: 'createAgentTask',
          description: 'Create a VISARA task for the owner to review and approve.',
          parameters: {
            type: 'object',
            properties: {
              agentName: { type: 'string', enum: [...VISARA_AGENTS] },
              description: { type: 'string' },
              requiresApproval: { type: 'boolean' },
              actionType: { type: 'string' },
            },
            required: ['agentName', 'description', 'requiresApproval', 'actionType'],
            additionalProperties: false,
          },
        }],
        audio: {
          input: {
            format: { type: 'audio/pcm', rate: 24000 },
            transcription: { model: 'gpt-transcribe' },
            turn_detection: { type: 'semantic_vad' },
          },
          output: {
            format: { type: 'audio/pcm', rate: 24000 },
            voice: 'marin',
          },
        },
      },
    }));
  });

  upstream.on('message', (raw) => {
    if (clientWs.readyState !== WebSocket.OPEN) return;
    try {
      const event = JSON.parse(raw.toString()) as Record<string, any>;
      if (event.type === 'session.updated') {
        configured = true;
        clientWs.send(JSON.stringify({ status: 'connected' }));
      } else if (event.type === 'error') {
        clientWs.send(JSON.stringify({ error: event.error?.message || 'OpenAI Realtime error.' }));
      } else if (event.type === 'input_audio_buffer.speech_started') {
        clientWs.send(JSON.stringify({ interrupted: true }));
      } else if (event.type === 'conversation.item.input_audio_transcription.completed') {
        clientWs.send(JSON.stringify({ inputTranscript: event.transcript || '' }));
      } else if (event.type === 'response.output_audio_transcript.delta') {
        clientWs.send(JSON.stringify({ outputTranscript: event.delta || '' }));
      } else if (event.type === 'response.output_audio.delta') {
        clientWs.send(JSON.stringify({ audio: event.delta }));
      } else if (event.type === 'response.function_call_arguments.done') {
        clientWs.send(JSON.stringify({
          toolTriggered: {
            id: event.call_id,
            name: event.name,
            args: (() => { try { return JSON.parse(event.arguments || '{}'); } catch { return {}; } })(),
          },
        }));
        upstream.send(JSON.stringify({
          type: 'conversation.item.create',
          item: {
            type: 'function_call_output',
            call_id: event.call_id,
            output: JSON.stringify({ queued: true, note: 'Task sent to VISARA for owner review.' }),
          },
        }));
        upstream.send(JSON.stringify({ type: 'response.create', response: { output_modalities: ['audio'] } }));
      } else if (event.type === 'session.created' && !configured) {
        // Wait for session.updated before reporting the voice session ready.
      }
    } catch (err) {
      console.error('Could not process OpenAI Realtime event:', err);
    }
  });

  upstream.on('error', (err) => {
    if (clientWs.readyState === WebSocket.OPEN) clientWs.send(JSON.stringify({ error: err.message }));
  });
  upstream.on('close', () => {
    if (clientWs.readyState === WebSocket.OPEN) clientWs.send(JSON.stringify({ status: 'closed' }));
    if (clientWs.readyState === WebSocket.OPEN) clientWs.close();
  });

  clientWs.on('message', (raw) => {
    if (upstream.readyState !== WebSocket.OPEN) return;
    try {
      const msg = JSON.parse(raw.toString()) as { audio?: string; text?: string };
      if (msg.audio) {
        upstream.send(JSON.stringify({ type: 'input_audio_buffer.append', audio: msg.audio }));
      } else if (msg.text) {
        upstream.send(JSON.stringify({
          type: 'conversation.item.create',
          item: { type: 'message', role: 'user', content: [{ type: 'input_text', text: msg.text }] },
        }));
        upstream.send(JSON.stringify({ type: 'response.create', response: { output_modalities: ['audio'] } }));
      }
    } catch {
      // Ignore malformed client frames.
    }
  });

  clientWs.on('close', () => {
    if (upstream.readyState === WebSocket.OPEN || upstream.readyState === WebSocket.CONNECTING) {
      upstream.close();
    }
  });
});

// Vite Middleware in Development / Static Dist in Production
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`VISARA server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
