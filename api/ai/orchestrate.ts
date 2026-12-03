const SYSTEM_PROMPT = [
  'You are VISARA, a private executive AI assistant created by VISIBYL TECHNOLOGIES.',
  'Help the owner with business operations, research, writing, scheduling and everyday questions.',
  'Be concise, practical and honest. Never claim an external action succeeded unless it actually did.',
  'Never invent facts, business listings, prices or bank details.',
  'Sending messages, publishing, payments and outreach require explicit owner approval.',
  'Ordinary greetings and questions are normal conversation, not tasks.',
  'Return a single valid JSON object with: spokenReply, agentName, taskDescription, actionType, requiresApproval, actionSummary, searchQuery, targetRecipient, draftSubject, draftBody, platform, dueInHours.',
  'For ordinary conversation set actionType to none and requiresApproval to false.',
].join(' ');

export default async function handler(req: any, res: any) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'GET') {
    return res.status(200).json({ ok: true, provider: 'gemini', model: 'gemini-3.5-flash-lite' });
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: 'Gemini API key is missing. Add GEMINI_API_KEY from Google AI Studio to Vercel Production.' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const command = typeof body.command === 'string' ? body.command.trim() : '';
  if (!command) return res.status(400).json({ error: 'Please enter a message before sending.' });

  const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
  const knowledge = Array.isArray(body.knowledgeContext) ? body.knowledgeContext.slice(0, 12) : [];
  const payments = Array.isArray(body.paymentProfiles) ? body.paymentProfiles : [];
  const context = [
    knowledge.length ? 'KNOWLEDGE BASE:\\n' + knowledge.map((k: any) => '[' + (k.category || 'General') + '] ' + (k.title || '') + ': ' + (k.content || '')).join('\\n') : '',
    payments.length ? 'VERIFIED PAYMENT PROFILES:\\n' + payments.map((p: any) => (p.businessName || '') + ' | ' + (p.bankName || '') + ' | ' + (p.accountNumber || '') + ' | ' + (p.accountName || '') + ' | ' + (p.instructions || '')).join('\\n') : '',
    history.length ? 'RECENT CONVERSATION:\\n' + history.map((m: any) => String(m.role || 'user').toUpperCase() + ': ' + String(m.content || '').slice(0, 3000)).join('\\n') : '',
  ].filter(Boolean).join('\\n\\n');

  const prompt = SYSTEM_PROMPT + '\\n\\n' + context + '\\n\\nOWNER MESSAGE: ' + command;
  const parts: any[] = [{ text: prompt }];
  if (typeof body.imageDataUrl === 'string') {
    const comma = body.imageDataUrl.indexOf(',');
    const header = comma > 0 ? body.imageDataUrl.slice(0, comma) : '';
    const mimeType = header.startsWith('data:') ? header.slice(5).split(';')[0] : '';
    const imageBase64 = comma > 0 ? body.imageDataUrl.slice(comma + 1) : '';
    if (mimeType.startsWith('image/') && imageBase64) {
      parts.push({ inline_data: { mime_type: mimeType, data: imageBase64 } });
    }
  }

  try {
    const upstream = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.4, maxOutputTokens: 1200 },
      }),
    });

    const payload = await upstream.json() as any;
    if (!upstream.ok) {
      console.error('VISARA Gemini API error:', upstream.status, payload?.error?.message || 'unknown');
      return res.status(502).json({ error: payload?.error?.message || 'Gemini could not process this message.' });
    }

    const raw = (payload?.candidates?.[0]?.content?.parts || []).map((part: any) => part.text || '').join('').trim();
    if (!raw) {
      const reason = payload?.promptFeedback?.blockReason || payload?.candidates?.[0]?.finishReason;
      return res.status(502).json({ error: reason ? 'Gemini could not complete the response: ' + reason : 'Gemini returned an empty response.' });
    }

    let plan: any;
    try {
      plan = JSON.parse(raw);
    } catch {
      plan = { spokenReply: raw, agentName: 'Personal Assistant Agent', taskDescription: '', actionType: 'none', requiresApproval: false, actionSummary: '' };
    }
    if (!plan || typeof plan.spokenReply !== 'string' || !plan.spokenReply.trim()) {
      return res.status(502).json({ error: 'Gemini returned an incomplete response.' });
    }

    const agents = ['Personal Assistant Agent','Sales and Lead Generation Agent','WhatsApp Communication Agent','Email Management Agent','Social Media Management Agent','Research Agent','Administrative Agent','Finance Operations Agent'];
    const actions = ['none','lead_discovery','draft_email','send_email','whatsapp_reply','social_post','schedule_followup','prepare_payment_instructions','research_summary','create_task'];
    if (!agents.includes(plan.agentName)) plan.agentName = 'Personal Assistant Agent';
    if (!actions.includes(plan.actionType)) plan.actionType = 'none';
    plan.requiresApproval = plan.requiresApproval === true;
    return res.status(200).json(plan);
  } catch (error) {
    console.error('VISARA Gemini handler failed:', error);
    return res.status(502).json({ error: error instanceof Error ? error.message : 'Gemini could not process this request.' });
  }
}
